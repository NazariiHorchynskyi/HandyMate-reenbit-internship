using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Application.Estimates;

/// <summary>
/// Finds (with its Line items), adds and removes an Estimate, and saves. The Job and the Provider are loaded through <c>IJobRepository</c> and
/// <c>IProviderRepository</c>, which share the Estimate repository's unit of work, so one save writes all three.
/// </summary>
public interface IEstimateRepository
{
    void Add(Estimate estimate);

    /// <summary>The Estimate with its Line items, tracked, through the isolation filter; null when missing or another Provider's.</summary>
    Task<Estimate?> FindAsync(Guid estimateId, CancellationToken cancellationToken);

    /// <summary>Marks the Estimate for deletion; the next save deletes it with its Line items.</summary>
    void Remove(Estimate estimate);

    /// <summary>Whether the Job has an Invoice, through the isolation filter (Design Note 5.1-T1): the Estimate is locked while it does.</summary>
    Task<bool> JobHasInvoiceAsync(Guid jobId, CancellationToken cancellationToken);

    /// <summary>The Job's Customer, tracked, through the isolation filter; archived Customers count.</summary>
    Task<Customer?> FindCustomerAsync(Guid customerId, CancellationToken cancellationToken);

    /// <summary>
    /// Saves everything tracked. On <see cref="EstimateSaveResult.ChangedElsewhere"/> (the Provider's or the Estimate's version changed after it was loaded) or
    /// <see cref="EstimateSaveResult.AlreadyExists"/> nothing is saved and every tracked entity is forgotten, so the next
    /// load reads the rows as they are now.
    /// </summary>
    Task<EstimateSaveResult> SaveChangesAsync(CancellationToken cancellationToken);
}

public enum EstimateSaveResult
{
    Saved,

    /// <summary>The Provider's or the Estimate's version changed after it was loaded: another save took the number first, or changed the Estimate.</summary>
    ChangedElsewhere,

    /// <summary>The Job already has an Estimate (the unique index on the Job).</summary>
    AlreadyExists,
}