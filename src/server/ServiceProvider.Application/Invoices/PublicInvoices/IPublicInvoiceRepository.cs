using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Application.Invoices.PublicInvoices;

/// <summary>
/// The one writer of the Invoice's Customer link (Story 5.9, Design Note 5.9-T1, decision 12), the twin of
/// <c>IPublicEstimateRepository</c>: nobody is signed in, so it finds the Invoice by its token, ignoring the Provider isolation
/// filter, and from then on acts as that Invoice's Provider, so the isolation guard checks the save against it.
/// </summary>
public interface IPublicInvoiceRepository
{
    /// <summary>The Invoice with that exact token, tracked, with its Provider's time zone; null when none has it (also a deleted one).</summary>
    Task<PublicInvoiceTarget?> FindByTokenAsync(string token, CancellationToken cancellationToken);

    /// <summary>
    /// Forgets everything tracked, so the next <see cref="FindByTokenAsync"/> reads the rows as they are now. Used when a decision is made
    /// without a save: a tracked Invoice would otherwise come back with the values loaded before.
    /// </summary>
    void Forget();

    /// <summary>Adds the event of a payment; the next save writes it with the Invoice and the Job in one transaction.</summary>
    void AddEvent(InvoiceEvent invoiceEvent);

    /// <summary>
    /// Saves everything tracked. On <see cref="InvoiceSaveResult.ChangedElsewhere"/> (the Invoice's or the Job's version changed after
    /// it was loaded, or either is gone) nothing is saved and every tracked entity is forgotten, so the next find reads the rows as they are now.
    /// </summary>
    Task<InvoiceSaveResult> SaveChangesAsync(CancellationToken cancellationToken);
}

/// <summary>An Invoice found by its token, tracked, and the time zone of its Provider (the day of the payment).</summary>
public sealed record PublicInvoiceTarget(Invoice Invoice, string TimeZoneId);