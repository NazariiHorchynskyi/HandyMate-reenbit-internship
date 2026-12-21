using NSubstitute;

using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Invoices.PublicInvoices;
using ServiceProvider.Application.Invoices.PublicInvoices.RejectInvoice;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Notifications;

namespace ServiceProvider.Application.Tests.Invoices.PublicInvoices.RejectInvoice;

/// <summary>
/// The live-update hints of a rejection (Story 6.7, live updates T1 and T3, section 2): after the save, one <c>NotificationCreated</c> to the
/// Invoice's Provider and one <c>DocumentChanged</c> with the saved version; nothing for a refused rejection. A save lost once sends
/// once, for the attempt that saved, and saves lost on every attempt send nothing: the retry tests of the main part.
/// </summary>
public sealed partial class RejectInvoiceCommandHandlerTests
{
    [Fact]
    public async Task A_saved_rejection_sends_one_NotificationCreated_and_one_DocumentChanged_with_the_saved_version()
    {
        var added = RecordNotifications();
        var (invoice, job) = StoredUntil(Now.AddDays(1));

        await HandleAsync(invoice.Version, Comment);

        var notification = Assert.Single(added);
        await _realtime.Received(1).NotificationCreatedAsync(
            Arg.Is<Notification>(sent => sent == notification && sent.ProviderId == invoice.ProviderId), job.Id, Arg.Any<CancellationToken>());
        await _realtime.Received(1).DocumentChangedAsync(
            new RealtimeDocumentChange(RealtimeDocumentKind.Invoice, invoice.Id, invoice.JobId, invoice.ProviderId, DocumentChange.Rejected, invoice.Version),
            Arg.Any<CancellationToken>());
        Assert.Equal(2, _realtime.ReceivedCalls().Count());
    }

    [Theory]
    [InlineData(null)]
    [InlineData("  ")]
    public async Task An_invalid_comment_sends_nothing(string? comment)
    {
        var (invoice, _) = StoredUntil(Now.AddDays(1));

        await HandleAsync(invoice.Version, comment);

        Assert.Empty(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_refused_rejection_sends_nothing()
    {
        var (invoice, job) = StoredUntil(Now.AddDays(1));
        job.Cancel(new DateOnly(2026, 12, 1));

        await HandleAsync(invoice.Version, Comment);

        Assert.Empty(_realtime.ReceivedCalls());
    }
}