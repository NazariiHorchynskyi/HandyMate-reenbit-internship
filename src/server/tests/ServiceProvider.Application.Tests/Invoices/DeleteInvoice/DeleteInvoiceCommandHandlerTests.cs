using NSubstitute;

using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Invoices.DeleteInvoice;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Application.Tests.Jobs;
using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Application.Tests.Invoices.DeleteInvoice;

/// <summary>
/// The live-update hint of an Invoice delete (Story 6.7, live updates T1, section 2): one <c>VersionChanged</c> with no version after
/// the save; nothing for a refused delete or a lost save, also the one that finds the Invoice gone. The delete itself is covered by
/// the Api tests of Story 5.8.
/// </summary>
public sealed class DeleteInvoiceCommandHandlerTests
{
    private static readonly DateTimeOffset UtcNow = new(2026, 12, 4, 5, 0, 0, TimeSpan.Zero);

    private readonly IInvoiceRepository _repository = Substitute.For<IInvoiceRepository>();
    private readonly IRealtimePublisher _realtime = Substitute.For<IRealtimePublisher>();
    private readonly DeleteInvoiceCommandHandler _handler;
    private readonly Invoice _invoice;

    public DeleteInvoiceCommandHandlerTests()
    {
        _invoice = JobWithDocuments.PendingInvoiceOf(UtcNow.AddDays(-1)).Invoice;
        _repository.FindAsync(_invoice.Id, Arg.Any<CancellationToken>()).Returns(_invoice);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.Saved);
        _handler = new DeleteInvoiceCommandHandler(_repository, _realtime);
    }

    [Fact]
    public async Task A_saved_delete_sends_one_VersionChanged_with_no_version()
    {
        var result = await _handler.HandleAsync(new DeleteInvoiceCommand(_invoice.Id, 0), CancellationToken.None);

        Assert.Equal(DeleteInvoiceStatus.Deleted, result.Status);
        await _realtime.Received(1).VersionChangedAsync(RealtimeDocumentKind.Invoice, _invoice.Id, null, Arg.Any<CancellationToken>());
        Assert.Single(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_refused_delete_sends_nothing()
    {
        await _handler.HandleAsync(new DeleteInvoiceCommand(Guid.NewGuid(), 0), CancellationToken.None);
        await _handler.HandleAsync(new DeleteInvoiceCommand(_invoice.Id, 2), CancellationToken.None);

        Assert.Empty(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_lost_save_sends_nothing_also_when_the_Invoice_is_gone_by_then()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.ChangedElsewhere);
        _repository.FindAsync(_invoice.Id, Arg.Any<CancellationToken>()).Returns(_invoice, (Invoice?)null);

        var result = await _handler.HandleAsync(new DeleteInvoiceCommand(_invoice.Id, 0), CancellationToken.None);

        Assert.Equal(DeleteInvoiceStatus.Deleted, result.Status);
        Assert.Empty(_realtime.ReceivedCalls());
    }
}