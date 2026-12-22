using NSubstitute;

using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Invoices.PayInvoiceInCash;
using ServiceProvider.Application.Realtime;

namespace ServiceProvider.Application.Tests.Invoices.PayInvoiceInCash;

/// <summary>
/// The live-update hint of Paid in cash (Story 6.7, live updates T1 and T3, section 2): one <c>DocumentChanged</c> with the saved version
/// after the save and no notification (the Provider did it), also when the read back fails; nothing for a refused one (a lost save:
/// <c>A_lost_save_is_changed_elsewhere_with_no_repeat_and_no_read_back</c>).
/// </summary>
public sealed partial class PayInvoiceInCashCommandHandlerTests
{
    [Fact]
    public async Task A_saved_Paid_in_cash_sends_one_DocumentChanged_with_the_saved_version_and_no_notification()
    {
        var (invoice, _) = Stored();
        var version = invoice.Version;

        await _handler.HandleAsync(new PayInvoiceInCashCommand(invoice.Id, version), CancellationToken.None);

        await _realtime.Received(1).DocumentChangedAsync(
            new RealtimeDocumentChange(RealtimeDocumentKind.Invoice, invoice.Id, invoice.JobId, invoice.ProviderId, DocumentChange.PaidInCash, version + 1),
            Arg.Any<CancellationToken>());
        Assert.Single(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_saved_Paid_in_cash_sends_DocumentChanged_even_when_the_read_back_fails()
    {
        var (invoice, _) = Stored();
        var version = invoice.Version;
        _reader.GetAsync(Arg.Any<Guid>(), Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>())
            .Returns<InvoiceDetails?>(_ => throw new OperationCanceledException());

        await Assert.ThrowsAsync<OperationCanceledException>(
            () => _handler.HandleAsync(new PayInvoiceInCashCommand(invoice.Id, version), CancellationToken.None));

        await _realtime.Received(1).DocumentChangedAsync(
            new RealtimeDocumentChange(RealtimeDocumentKind.Invoice, invoice.Id, invoice.JobId, invoice.ProviderId, DocumentChange.PaidInCash, version + 1),
            Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_refused_Paid_in_cash_sends_nothing()
    {
        var (invoice, _) = Stored();

        await _handler.HandleAsync(new PayInvoiceInCashCommand(Guid.NewGuid(), 0), CancellationToken.None);
        await _handler.HandleAsync(new PayInvoiceInCashCommand(invoice.Id, invoice.Version + 1), CancellationToken.None);

        Assert.Empty(_realtime.ReceivedCalls());
    }
}