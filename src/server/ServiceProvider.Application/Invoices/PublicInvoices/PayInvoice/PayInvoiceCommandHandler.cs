using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Invoices.PublicInvoices.PayInvoice;

/// <summary>
/// The Customer pays an Invoice from the link (Story 5.9, Design Note 5.9-T1, section 2), the twin of
/// <c>AnswerEstimateCommandHandler</c>. The checks run in this order, with the clock read once: the token shape, the lookup,
/// Canceled, already answered (Paid or Rejected, whatever the version and the link time), a Pending one needs a working link, a stale
/// version. Then one save: <see cref="Invoice.Pay"/>, <see cref="Job.Complete"/> and the event.
/// </summary>
public sealed class PayInvoiceCommandHandler(IPublicInvoiceRepository repository, IPublicInvoiceReader reader, TimeProvider timeProvider)
{
    /// <summary>How many times the payment is tried when another save got in between, as the Estimate's answer.</summary>
    public const int MaxSaveAttempts = 3;

    public async Task<PayInvoiceResult> HandleAsync(PayInvoiceCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // The clock is read once: the link check and the day of the payment use the same moment.
        var now = timeProvider.GetUtcNow();
        if (!DocumentLinkToken.IsWellFormed(command.Token))
        {
            return PayInvoiceResult.LinkExpired();
        }

        // Each attempt loads again by the token and runs every check again. A lost save forgets everything tracked, so the event is
        // never added twice. Only a save that lost to the Job alone saves on a later try; one that lost to the Invoice's own version is
        // refused by the checks again.
        for (var attempt = 1; attempt <= MaxSaveAttempts; attempt++)
        {
            var target = await repository.FindByTokenAsync(command.Token, cancellationToken);
            if (target is null)
            {
                return PayInvoiceResult.LinkExpired();
            }

            var invoice = target.Invoice;
            var refused = Refuse(invoice, now);
            if (refused is not null)
            {
                return refused;
            }

            if (command.Version != invoice.Version)
            {
                return PayInvoiceResult.ChangedElsewhere();
            }

            var job = await repository.FindJobAsync(invoice, cancellationToken);
            if (job is null || job.Status != JobStatus.Active)
            {
                // The Job is gone or no longer Active after the lookup: nothing is saved, and the row as it is now decides.
                return await LostSaveAsync(command.Token, now, cancellationToken);
            }

            repository.AddEvent(invoice.Pay(now, target.TimeZoneId));
            job.Complete(invoice.PaidOn!.Value);

            if (await repository.SaveChangesAsync(cancellationToken) != InvoiceSaveResult.Saved)
            {
                continue;
            }

            // The payment is saved. A read-back that finds nothing is not "changed elsewhere", which would ask the Customer to pay
            // again: it is the answer just saved, as the next tap would hear.
            var record = await reader.FindAsync(command.Token, cancellationToken);
            return record is null ? PayInvoiceResult.AlreadyAnswered(AnswerOf(invoice)) : PayInvoiceResult.Paid(record.View);
        }

        // Every attempt lost its save: the row as it is now decides.
        return await LostSaveAsync(command.Token, now, cancellationToken);
    }

    // The checks of section 2 that give an answer before the version: null when the Invoice is Pending with a working link.
    private static PayInvoiceResult? Refuse(Invoice invoice, DateTimeOffset now)
    {
        if (invoice.Status == InvoiceStatus.Canceled)
        {
            return PayInvoiceResult.Canceled();
        }

        // Before the version: a payment raises it, so a second tap with the old version still hears "already answered".
        if (invoice.Status is InvoiceStatus.Paid or InvoiceStatus.Rejected)
        {
            return PayInvoiceResult.AlreadyAnswered(AnswerOf(invoice));
        }

        return DocumentRules.IsLinkWorking(invoice.LinkExpiresAt, now) ? null : PayInvoiceResult.LinkExpired();
    }

    // Another save won (a payment, an edit, a Cancel or a move back to Active): the row as it is now decides, with the same checks
    // as the read, so the Customer is not sent to reload a page that is gone; only a Pending Invoice whose link works is reloaded.
    private async Task<PayInvoiceResult> LostSaveAsync(string token, DateTimeOffset now, CancellationToken cancellationToken)
    {
        var current = await repository.FindByTokenAsync(token, cancellationToken);
        if (current is null)
        {
            return PayInvoiceResult.LinkExpired();
        }

        return Refuse(current.Invoice, now) ?? PayInvoiceResult.ChangedElsewhere();
    }

    private static PublicInvoiceAnswer AnswerOf(Invoice invoice) =>
        new(invoice.PaidOn, invoice.RejectedOn, invoice.RejectedOn is null ? null : invoice.CustomerComment);
}