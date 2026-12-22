using NSubstitute;

using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Invoices.UpdateInvoice;
using ServiceProvider.Application.Realtime;

namespace ServiceProvider.Application.Tests.Invoices.UpdateInvoice;

/// <summary>
/// The live-update hint of an Invoice edit (Story 6.7, live updates T1 and T3, section 2): one <c>DocumentChanged</c> with the saved version
/// after the save, also when the read back fails; nothing for a refused edit or a lost save.
/// </summary>
public sealed partial class UpdateInvoiceCommandHandlerTests
{
    [Fact]
    public async Task A_saved_edit_sends_one_DocumentChanged_with_the_saved_version()
    {
        var result = await _handler.HandleAsync(new UpdateInvoiceCommand(_invoice.Id, [Labor], 0), CancellationToken.None);

        Assert.Equal(UpdateInvoiceStatus.Changed, result.Status);
        await _realtime.Received(1).DocumentChangedAsync(
            new RealtimeDocumentChange(RealtimeDocumentKind.Invoice, _invoice.Id, _invoice.JobId, _invoice.ProviderId, DocumentChange.Edited, 1),
            Arg.Any<CancellationToken>());
        Assert.Single(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_saved_edit_sends_DocumentChanged_even_when_the_read_back_fails()
    {
        _reader.GetAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns<InvoiceDetails?>(_ => throw new OperationCanceledException());

        await Assert.ThrowsAsync<OperationCanceledException>(
            () => _handler.HandleAsync(new UpdateInvoiceCommand(_invoice.Id, [Labor], 0), CancellationToken.None));

        await _realtime.Received(1).DocumentChangedAsync(
            new RealtimeDocumentChange(RealtimeDocumentKind.Invoice, _invoice.Id, _invoice.JobId, _invoice.ProviderId, DocumentChange.Edited, 1),
            Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_refused_edit_sends_nothing()
    {
        await _handler.HandleAsync(new UpdateInvoiceCommand(Guid.NewGuid(), [Labor], 0), CancellationToken.None);
        await _handler.HandleAsync(new UpdateInvoiceCommand(_invoice.Id, [Labor], 3), CancellationToken.None);
        await _handler.HandleAsync(new UpdateInvoiceCommand(_invoice.Id, [], 0), CancellationToken.None);

        Assert.Empty(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_lost_save_sends_nothing()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.ChangedElsewhere);

        var result = await _handler.HandleAsync(new UpdateInvoiceCommand(_invoice.Id, [Labor], 0), CancellationToken.None);

        Assert.Equal(UpdateInvoiceStatus.ChangedElsewhere, result.Status);
        Assert.Empty(_realtime.ReceivedCalls());
    }
}