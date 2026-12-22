using NSubstitute;

using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Invoices.DeleteInvoice;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Application.Tests.Invoices.DeleteInvoice;

/// <summary>
/// The live-update hint of an Invoice delete (Story 6.7, live updates T1 and T3, section 2): one <c>DocumentChanged</c> <c>Deleted</c> with no version after
/// the save; nothing for a refused delete or a lost save, whether the Invoice is gone by then (another save sent it) or still there.
/// </summary>
public sealed partial class DeleteInvoiceCommandHandlerTests
{
    [Fact]
    public async Task A_saved_delete_sends_one_DocumentChanged_with_no_version()
    {
        var result = await _handler.HandleAsync(new DeleteInvoiceCommand(_invoice.Id, 0), CancellationToken.None);

        Assert.Equal(DeleteInvoiceStatus.Deleted, result.Status);
        await _realtime.Received(1).DocumentChangedAsync(
            new RealtimeDocumentChange(RealtimeDocumentKind.Invoice, _invoice.Id, _invoice.JobId, _invoice.ProviderId, DocumentChange.Deleted, null),
            Arg.Any<CancellationToken>());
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
    public async Task A_lost_save_sends_nothing_when_the_Invoice_is_gone_by_then()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.ChangedElsewhere);
        _repository.FindAsync(_invoice.Id, Arg.Any<CancellationToken>()).Returns(_invoice, (Invoice?)null);

        var result = await _handler.HandleAsync(new DeleteInvoiceCommand(_invoice.Id, 0), CancellationToken.None);

        Assert.Equal(DeleteInvoiceStatus.Deleted, result.Status);
        Assert.Empty(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_lost_save_sends_nothing_when_the_Invoice_is_still_there()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.ChangedElsewhere);

        var result = await _handler.HandleAsync(new DeleteInvoiceCommand(_invoice.Id, 0), CancellationToken.None);

        Assert.Equal(DeleteInvoiceStatus.ChangedElsewhere, result.Status);
        Assert.Empty(_realtime.ReceivedCalls());
    }
}