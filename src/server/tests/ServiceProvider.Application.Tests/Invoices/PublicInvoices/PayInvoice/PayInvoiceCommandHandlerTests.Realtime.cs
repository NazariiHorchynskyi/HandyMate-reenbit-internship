using NSubstitute;

using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Invoices.PublicInvoices;
using ServiceProvider.Application.Invoices.PublicInvoices.PayInvoice;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Notifications;

namespace ServiceProvider.Application.Tests.Invoices.PublicInvoices.PayInvoice;

/// <summary>
/// The live-update hints of a payment (Story 6.7, live updates T1, section 2): after the save, one <c>NotificationCreated</c> to the
/// Invoice's Provider and one <c>VersionChanged</c> with the saved version; nothing for a refused payment or a save lost on every attempt.
/// </summary>
public sealed partial class PayInvoiceCommandHandlerTests
{
    [Fact]
    public async Task A_saved_payment_sends_one_NotificationCreated_and_one_VersionChanged_with_the_saved_version()
    {
        var added = RecordNotifications();
        var (invoice, job) = StoredUntil(Now.AddDays(1));

        await HandleAsync(invoice.Version);

        var notification = Assert.Single(added);
        await _realtime.Received(1).NotificationCreatedAsync(
            Arg.Is<Notification>(sent => sent == notification && sent.ProviderId == invoice.ProviderId), job.Id, Arg.Any<CancellationToken>());
        await _realtime.Received(1).VersionChangedAsync(RealtimeDocumentKind.Invoice, invoice.Id, invoice.Version, Arg.Any<CancellationToken>());
        Assert.Equal(2, _realtime.ReceivedCalls().Count());
    }

    [Fact]
    public async Task A_refused_payment_sends_nothing()
    {
        var (invoice, job) = StoredUntil(Now.AddDays(1));
        job.Cancel(new DateOnly(2026, 12, 1));

        await HandleAsync(invoice.Version);

        Assert.Empty(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_stale_version_sends_nothing()
    {
        var (invoice, _) = StoredUntil(Now.AddDays(1));

        await HandleAsync(invoice.Version + 1);

        Assert.Empty(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_save_lost_once_then_saved_sends_once_with_the_saved_attempts_notification()
    {
        var added = RecordNotifications();
        var (first, _) = NewInvoice(Now.AddDays(1));
        var (again, againJob) = NewInvoice(Now.AddDays(1));
        _repository.FindByTokenAsync(Token, Arg.Any<CancellationToken>())
            .Returns(new PublicInvoiceTarget(first, LosAngeles, JobTitle), new PublicInvoiceTarget(again, LosAngeles, JobTitle));
        _jobs.FindToCompleteAsync(first.JobId, Arg.Any<CancellationToken>()).Returns(NewInvoice(Now).Job);
        _jobs.FindToCompleteAsync(again.JobId, Arg.Any<CancellationToken>()).Returns(againJob);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.ChangedElsewhere, InvoiceSaveResult.Saved);

        await HandleAsync(first.Version);

        Assert.Equal(2, added.Count);
        await _realtime.Received(1).NotificationCreatedAsync(added[1], againJob.Id, Arg.Any<CancellationToken>());
        await _realtime.Received(1).VersionChangedAsync(RealtimeDocumentKind.Invoice, again.Id, again.Version, Arg.Any<CancellationToken>());
        Assert.Equal(2, _realtime.ReceivedCalls().Count());
    }

    [Fact]
    public async Task Saves_lost_on_every_attempt_send_nothing()
    {
        var targets = new List<PublicInvoiceTarget>();
        for (var load = 0; load <= PayInvoiceCommandHandler.MaxSaveAttempts; load++)
        {
            var (invoice, job) = NewInvoice(Now.AddDays(1));
            _jobs.FindToCompleteAsync(invoice.JobId, Arg.Any<CancellationToken>()).Returns(job);
            targets.Add(new PublicInvoiceTarget(invoice, LosAngeles, JobTitle));
        }

        _repository.FindByTokenAsync(Token, Arg.Any<CancellationToken>()).Returns(targets[0], [.. targets.Skip(1)]);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.ChangedElsewhere);

        await HandleAsync(0);

        Assert.Empty(_realtime.ReceivedCalls());
    }
}