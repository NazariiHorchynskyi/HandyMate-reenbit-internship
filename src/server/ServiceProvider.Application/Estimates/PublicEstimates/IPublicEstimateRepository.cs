using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Notifications;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Application.Estimates.PublicEstimates;

/// <summary>
/// The one writer of the Customer's link (Story 4.8, Design Note 4.8-T1, decision 1): nobody is signed in, so it finds the
/// Estimate by its token, ignoring the Provider isolation filter, and from then on acts as that Estimate's Provider, so the
/// isolation guard checks the save against it.
/// </summary>
public interface IPublicEstimateRepository
{
    /// <summary>The Estimate with that exact token, tracked, with its Provider's time zone and the details to show; null when none has it (also a deleted one).</summary>
    Task<PublicEstimateTarget?> FindByTokenAsync(string token, CancellationToken cancellationToken);

    /// <summary>Adds the event of an answer; the next save writes it with the Estimate in one transaction.</summary>
    void AddEvent(EstimateEvent estimateEvent);

    /// <summary>
    /// Adds the notification of an answer (Story 6.7, Design Note 6.7-T1, section 2); the next save writes it with the Estimate
    /// and its event in one transaction, so a retried save writes exactly one row.
    /// </summary>
    void AddNotification(Notification notification);

    /// <summary>
    /// The Provider and the Job of a found <paramref name="estimate"/>, tracked, with the Job's Invoice (Story 5.1, Design Note
    /// 5.1-T1), read through the isolation filter as the Estimate's Provider; null when the Job is gone.
    /// </summary>
    Task<InvoiceSource?> FindInvoiceSourceAsync(Estimate estimate, CancellationToken cancellationToken);

    /// <summary>Adds the Invoice made on approval; the next save writes it with the answer in one transaction.</summary>
    void AddInvoice(Invoice invoice);

    /// <summary>
    /// Saves everything tracked. On <see cref="EstimateSaveResult.ChangedElsewhere"/> (the Estimate's version changed after it was
    /// loaded, or on an approval the Provider's) nothing is saved and every tracked entity is forgotten, so the next find reads the row as it is now.
    /// </summary>
    Task<EstimateSaveResult> SaveChangesAsync(CancellationToken cancellationToken);
}

/// <summary>An Estimate found by its token, tracked, with the time zone of its Provider (the day of an answer) and the details to show of its Job and Customer (BUG-054): the current ones, as only an open document can be answered; the answer keeps them and its notification copies them.</summary>
public sealed record PublicEstimateTarget(Estimate Estimate, string TimeZoneId, DocumentDetails Details);

/// <summary>What an approval needs to make the Invoice: the Estimate's Provider (the number) and Job (one Invoice per Job), tracked.</summary>
public sealed record InvoiceSource(Provider Provider, Job Job);