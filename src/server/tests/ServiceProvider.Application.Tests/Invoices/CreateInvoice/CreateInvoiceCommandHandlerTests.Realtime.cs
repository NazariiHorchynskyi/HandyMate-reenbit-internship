using NSubstitute;

using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Invoices.CreateInvoice;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Tests.Invoices.CreateInvoice;

/// <summary>
/// The live-update hint of a new Invoice made directly (Story 6.7, live updates T3, section 2): one <c>DocumentChanged</c>
/// <c>Created</c> with version 0 to the saved Invoice's Provider after the save, also when the read back fails; nothing for a refused
/// create, a save refused because the Job has an Invoice now, or a lost save.
/// </summary>
public sealed partial class CreateInvoiceCommandHandlerTests
{
    [Fact]
    public async Task A_saved_Invoice_sends_one_DocumentChanged_Created_with_version_0()
    {
        await _handler.HandleAsync(new CreateInvoiceCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        var invoice = Assert.Single(_added);
        await _realtime.Received(1).DocumentChangedAsync(
            new RealtimeDocumentChange(RealtimeDocumentKind.Invoice, invoice.Id, _job.Id, _provider.Id, DocumentChange.Created, 0),
            Arg.Any<CancellationToken>());
        Assert.Single(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_saved_Invoice_sends_Created_even_when_the_read_back_fails()
    {
        _reader.GetAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns<InvoiceDetails?>(_ => throw new OperationCanceledException());

        await Assert.ThrowsAsync<OperationCanceledException>(
            () => _handler.HandleAsync(new CreateInvoiceCommand(Guid.NewGuid(), [Valve]), CancellationToken.None));

        await _realtime.Received(1).DocumentChangedAsync(
            Arg.Is<RealtimeDocumentChange>(change => change.Change == DocumentChange.Created), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_refused_create_sends_nothing()
    {
        _jobStatus = JobStatus.Completed;
        await _handler.HandleAsync(new CreateInvoiceCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);
        _jobStatus = JobStatus.Active;
        _jobHasInvoice = true;
        await _handler.HandleAsync(new CreateInvoiceCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);
        _jobHasInvoice = false;
        await _handler.HandleAsync(new CreateInvoiceCommand(Guid.NewGuid(), []), CancellationToken.None);

        Assert.Empty(_realtime.ReceivedCalls());
    }

    [Theory]
    [InlineData(InvoiceSaveResult.AlreadyExists)]
    [InlineData(InvoiceSaveResult.ChangedElsewhere)]
    public async Task A_save_that_did_not_save_sends_nothing(InvoiceSaveResult save)
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(save);

        await _handler.HandleAsync(new CreateInvoiceCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        Assert.Empty(_realtime.ReceivedCalls());
    }
}