using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Invoices;

/// <summary>
/// Adds an Invoice (Story 5.2, Design Note 5.2-T1), finds an Invoice of the signed-in Provider with its Line items (Story 5.3,
/// Design Note 5.3-T1) and saves. The Job, the Provider and the Customer are loaded through <c>IJobRepository</c>,
/// <c>IProviderRepository</c> and <c>ICustomerRepository</c>, which share the Invoice repository's unit of work, so one save writes the Invoice with its Line items
/// and the Provider's new number and version.
/// </summary>
public interface IInvoiceRepository
{
    void Add(Invoice invoice);

    /// <summary>The Invoice with its Line items, tracked, through the isolation filter; null when missing or another Provider's.</summary>
    Task<Invoice?> FindAsync(Guid invoiceId, CancellationToken cancellationToken);

    /// <summary>The Job of a found <paramref name="invoice"/>, tracked, through the isolation filter; null when the Job is gone (Paid in cash completes it with the Invoice, Story 5.9).</summary>
    Task<Job?> FindJobAsync(Invoice invoice, CancellationToken cancellationToken);

    /// <summary>The time zone of the Provider of a found <paramref name="invoice"/> (the day of the payment), through the isolation filter; null when it is not the signed-in Provider's.</summary>
    Task<string?> FindTimeZoneAsync(Invoice invoice, CancellationToken cancellationToken);

    /// <summary>
    /// Saves everything tracked. On <see cref="InvoiceSaveResult.ChangedElsewhere"/> (the Provider's or the Job's version changed after it
    /// was loaded, the same number was taken twice, the Job is gone, the Invoice's version or link token changed after it was loaded,
    /// or the save was a deadlock victim) or <see cref="InvoiceSaveResult.AlreadyExists"/>
    /// nothing is saved and every tracked entity is forgotten, so the next load reads the rows as they are now.
    /// </summary>
    Task<InvoiceSaveResult> SaveChangesAsync(CancellationToken cancellationToken);
}

public enum InvoiceSaveResult
{
    Saved,

    /// <summary>
    /// The Provider's version changed after it was loaded, the same number was taken twice, the Job's version changed (the Job was
    /// edited, canceled or completed after it was read: the handler reads it again to tell which), the Job is gone, the Invoice's
    /// version or link token changed after it was loaded or it was deleted, or the save was chosen as a deadlock victim: another save won.
    /// </summary>
    ChangedElsewhere,

    /// <summary>The Job already has an Invoice (the unique index on the Job).</summary>
    AlreadyExists,
}