using NSubstitute;

using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Invoices.PublicInvoices;
using ServiceProvider.Application.Invoices.PublicInvoices.RejectInvoice;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Notifications;

namespace ServiceProvider.Application.Tests.Invoices.PublicInvoices.RejectInvoice;

/// <summary>
/// The live-update hints of a rejection (Story 6.7, live updates T1, section 2): after the save, one <c>NotificationCreated</c> to the
/// Invoice's Provider and one <c>VersionChanged</c> with the saved version; nothing for a refused rejection or a save lost on every attempt.
/// </summary>
public sealed partial class RejectInvoiceCommandHandlerTests
{
    [Fact]
    public async Task A_saved_rejection_sends_one_NotificationCreated_and_one_VersionChanged_with_the_saved_version()
    {
        var added = RecordNotifications();
        var (invoice, job) = StoredUntil(Now.AddDays(1));

        await HandleAsync(invoice.Version, Comment);

        var notification = Assert.Single(added);
        await _realtime.Received(1).NotificationCreatedAsync(
            Arg.Is<Notification>(sent => sent == notification && sent.ProviderId == invoice.ProviderId), job.Id, Arg.Any<CancellationToken>());
        await _realtime.Received(1).VersionChangedAsync(RealtimeDocumentKind.Invoice, invoice.Id, invoice.Version, Arg.Any<CancellationToken>());
        Assert.Equal(2, _realtime.ReceivedCalls().Count());
    }

    [Fact]
    public async Task A_save_lost_once_and_then_saved_sends_one_NotificationCreated_and_one_VersionChanged_for_the_saving_attempt_only()
    {
        var added = RecordNotifications();
        var (first, _) = NewInvoice(Now.AddDays(1));
        var (again, againJob) = NewInvoice(Now.AddDays(1));
        _repository.FindByTokenAsync(Token, Arg.Any<CancellationToken>())
            .Returns(new PublicInvoiceTarget(first, LosAngeles, JobTitle), new PublicInvoiceTarget(again, LosAngeles, JobTitle));
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.ChangedElsewhere, InvoiceSaveResult.Saved);

        var result = await HandleAsync(first.Version, Comment);

        Assert.Equal(RejectInvoiceOutcome.Rejected, result.Outcome);

        // Two notifications were built, one for each attempt; only the one of the saved attempt is sent, with the saved Invoice.
        Assert.Equal(2, added.Count);
        await _realtime.Received(1).NotificationCreatedAsync(
            Arg.Is<Notification>(sent => sent == added[1] && sent.ProviderId == again.ProviderId), againJob.Id, Arg.Any<CancellationToken>());
        await _realtime.Received(1).VersionChangedAsync(RealtimeDocumentKind.Invoice, again.Id, again.Version, Arg.Any<CancellationToken>());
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

    [Fact]
    public async Task Saves_lost_on_every_attempt_send_nothing()
    {
        var targets = new List<PublicInvoiceTarget>();
        for (var load = 0; load <= RejectInvoiceCommandHandler.MaxSaveAttempts; load++)
        {
            targets.Add(new PublicInvoiceTarget(NewInvoice(Now.AddDays(1)).Invoice, LosAngeles, JobTitle));
        }

        _repository.FindByTokenAsync(Token, Arg.Any<CancellationToken>()).Returns(targets[0], [.. targets.Skip(1)]);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.ChangedElsewhere);

        await HandleAsync(0, Comment);

        Assert.Empty(_realtime.ReceivedCalls());
    }
}