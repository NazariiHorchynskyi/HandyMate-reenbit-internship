using NSubstitute;

using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Invoices.PayInvoiceInCash;
using ServiceProvider.Application.Realtime;

namespace ServiceProvider.Application.Tests.Invoices.PayInvoiceInCash;

/// <summary>
/// The live-update hint of Paid in cash (Story 6.7, live updates T1, section 2): one <c>VersionChanged</c> with the saved version
/// after the save and no notification (the Provider did it); nothing for a refused one or a lost save.
/// </summary>
public sealed partial class PayInvoiceInCashCommandHandlerTests
{
    [Fact]
    public async Task A_saved_Paid_in_cash_sends_one_VersionChanged_with_the_saved_version_and_no_notification()
    {
        var (invoice, _) = Stored();
        var version = invoice.Version;

        await _handler.HandleAsync(new PayInvoiceInCashCommand(invoice.Id, version), CancellationToken.None);

        await _realtime.Received(1).VersionChangedAsync(RealtimeDocumentKind.Invoice, invoice.Id, version + 1, Arg.Any<CancellationToken>());
        Assert.Single(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_refused_Paid_in_cash_sends_nothing()
    {
        var (invoice, _) = Stored();

        await _handler.HandleAsync(new PayInvoiceInCashCommand(Guid.NewGuid(), 0), CancellationToken.None);
        await _handler.HandleAsync(new PayInvoiceInCashCommand(invoice.Id, invoice.Version + 1), CancellationToken.None);

        Assert.Empty(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_lost_save_sends_nothing()
    {
        var (invoice, _) = Stored();
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.ChangedElsewhere);

        await _handler.HandleAsync(new PayInvoiceInCashCommand(invoice.Id, invoice.Version), CancellationToken.None);

        Assert.Empty(_realtime.ReceivedCalls());
    }
}