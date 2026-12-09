using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Application.Invoices;

/// <summary>
/// Adds an Invoice and saves (Story 5.2, Design Note 5.2-T1). The Job and the Provider are loaded through <c>IJobRepository</c> and
/// <c>IProviderRepository</c>, which share the Invoice repository's unit of work, so one save writes the Invoice with its Line items
/// and the Provider's new number and version.
/// </summary>
public interface IInvoiceRepository
{
    void Add(Invoice invoice);

    /// <summary>The Job's Customer, tracked, through the isolation filter; archived Customers count.</summary>
    Task<Customer?> FindCustomerAsync(Guid customerId, CancellationToken cancellationToken);

    /// <summary>
    /// Saves everything tracked. On <see cref="InvoiceSaveResult.ChangedElsewhere"/> (the Provider's or the Job's version changed after it
    /// was loaded, the same number was taken twice, the Job is gone, or the save was a deadlock victim) or <see cref="InvoiceSaveResult.AlreadyExists"/>
    /// nothing is saved and every tracked entity is forgotten, so the next load reads the rows as they are now.
    /// </summary>
    Task<InvoiceSaveResult> SaveChangesAsync(CancellationToken cancellationToken);
}

public enum InvoiceSaveResult
{
    Saved,

    /// <summary>
    /// The Provider's version changed after it was loaded, the same number was taken twice, the Job's version changed (the Job was
    /// edited, canceled or completed after it was read: the handler reads it again to tell which), the Job is gone, or the save was
    /// chosen as a deadlock victim: another save won.
    /// </summary>
    ChangedElsewhere,

    /// <summary>The Job already has an Invoice (the unique index on the Job).</summary>
    AlreadyExists,
}