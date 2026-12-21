using ServiceProvider.Application.Invoices.PublicInvoices.PayInvoice;
using ServiceProvider.Application.Notifications;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Application.Invoices.PublicInvoices.RejectInvoice;

/// <summary>
/// The Customer rejects an Invoice from the link (Story 5.10, Design Note 5.10/5.11-T1, section 2), the twin of
/// <c>PayInvoiceCommandHandler</c> without the Job. The checks run in this order, with the clock read once: the token shape, the
/// lookup, Canceled, already answered (Paid or Rejected, whatever the version and the link time), a Pending one needs a working
/// link, a stale version, and last the comment. Then one save: <see cref="Invoice.Reject"/> and the event.
/// </summary>
public sealed class RejectInvoiceCommandHandler(
    IPublicInvoiceRepository repository,
    IPublicInvoiceReader reader,
    TimeProvider timeProvider,
    IRealtimePublisher realtime)
{
    /// <summary>How many times the rejection is tried when another save got in between, as the payment.</summary>
    public const int MaxSaveAttempts = 3;

    public async Task<RejectInvoiceResult> HandleAsync(RejectInvoiceCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // The clock is read once: the link check and the day of the rejection use the same moment.
        var now = timeProvider.GetUtcNow();
        if (!DocumentLinkToken.IsWellFormed(command.Token))
        {
            return RejectInvoiceResult.LinkExpired();
        }

        // Each attempt loads again by the token and runs every check again. A lost save forgets everything tracked, so the event is
        // never added twice.
        for (var attempt = 1; attempt <= MaxSaveAttempts; attempt++)
        {
            var target = await repository.FindByTokenAsync(command.Token, cancellationToken);
            if (target is null)
            {
                return RejectInvoiceResult.LinkExpired();
            }

            var invoice = target.Invoice;
            var refused = Refuse(invoice, now);
            if (refused is not null)
            {
                return refused;
            }

            if (command.Version != invoice.Version)
            {
                return RejectInvoiceResult.ChangedElsewhere();
            }

            // Last, so the Customer hears "answered" or "expired" before a comment error.
            var errors = InvoiceCommentValidator.Validate(command.Comment);
            if (errors.Count > 0)
            {
                return RejectInvoiceResult.Invalid(errors);
            }

            repository.AddEvent(invoice.Reject(command.Comment, now, target.TimeZoneId));

            // Inside the loop with the event (Story 6.7, Design Note 6.7-T1, risk 4): a lost save forgets it, so a retried save
            // writes exactly one row.
            var notification = NotificationMapper.ForInvoice(invoice, InvoiceEventType.InvoiceRejected, target.JobTitle, now);
            repository.AddNotification(notification);

            if (await repository.SaveChangesAsync(cancellationToken) != InvoiceSaveResult.Saved)
            {
                continue;
            }

            // Only the attempt that saved sends, once (Story 6.7, live updates T1); the Provider is the saved Invoice's.
            // Sent together, so a stalled send delays the answer once.
            await Task.WhenAll(
                realtime.NotificationCreatedAsync(notification, invoice.JobId, cancellationToken),
                realtime.DocumentChangedAsync(RealtimeDocumentChange.Of(invoice, DocumentChange.Rejected), cancellationToken));

            // The rejection is saved. A read-back that finds nothing is not "changed elsewhere": it is the answer just saved, as the
            // next tap would hear.
            var record = await reader.FindAsync(command.Token, cancellationToken);
            return record is null ? RejectInvoiceResult.AlreadyAnswered(AnswerOf(invoice)) : RejectInvoiceResult.Rejected(record.View);
        }

        // Every attempt lost its save: the row as it is now decides.
        return await LostSaveAsync(command.Token, now, cancellationToken);
    }

    // The checks of section 2 that give an answer before the version: null when the Invoice is Pending with a working link.
    private static RejectInvoiceResult? Refuse(Invoice invoice, DateTimeOffset now)
    {
        // The same checks as the read: Canceled, then a Pending Invoice needs a working link (Paid and Rejected are open whatever the expiry).
        var outcome = PublicInvoiceQueryHandler.CheckLink(invoice.Status, invoice.LinkExpiresAt, now);
        if (outcome == PublicInvoiceOutcome.Canceled)
        {
            return RejectInvoiceResult.Canceled();
        }

        if (outcome == PublicInvoiceOutcome.LinkExpired)
        {
            return RejectInvoiceResult.LinkExpired();
        }

        // Before the version: an answer raises it, so a second tap with the old version still hears "already answered".
        return invoice.Status is InvoiceStatus.Paid or InvoiceStatus.Rejected ? RejectInvoiceResult.AlreadyAnswered(AnswerOf(invoice)) : null;
    }

    // Another save won (an answer, an edit, a Cancel or a move back to Active): the row as it is now decides, with the same checks
    // as the read; only a Pending Invoice whose link works is reloaded.
    private async Task<RejectInvoiceResult> LostSaveAsync(string token, DateTimeOffset now, CancellationToken cancellationToken)
    {
        // The Invoice found before is still tracked with the values read then, so forget it: the lookup must read the row as it is now.
        repository.Forget();
        var current = await repository.FindByTokenAsync(token, cancellationToken);
        if (current is null)
        {
            return RejectInvoiceResult.LinkExpired();
        }

        return Refuse(current.Invoice, now) ?? RejectInvoiceResult.ChangedElsewhere();
    }

    private static PublicInvoiceAnswer AnswerOf(Invoice invoice) =>
        new(invoice.PaidOn, invoice.RejectedOn, invoice.RejectedOn is null ? null : invoice.CustomerComment);
}