using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Application.Estimates.PublicEstimates;

/// <summary>
/// The one writer of the Customer's link (Story 4.8, Design Note 4.8-T1, decision 1): nobody is signed in, so it finds the
/// Estimate by its token, ignoring the Provider isolation filter, and from then on acts as that Estimate's Provider, so the
/// isolation guard checks the save against it.
/// </summary>
public interface IPublicEstimateRepository
{
    /// <summary>The Estimate with that exact token, tracked, with its Provider's time zone; null when none has it (also a deleted one).</summary>
    Task<PublicEstimateTarget?> FindByTokenAsync(string token, CancellationToken cancellationToken);

    /// <summary>Adds the event of an answer; the next save writes it with the Estimate in one transaction.</summary>
    void AddEvent(EstimateEvent estimateEvent);

    /// <summary>
    /// Saves everything tracked. On <see cref="EstimateSaveResult.ChangedElsewhere"/> (the Estimate's version changed after it was
    /// loaded) nothing is saved and every tracked entity is forgotten, so the next find reads the row as it is now.
    /// </summary>
    Task<EstimateSaveResult> SaveChangesAsync(CancellationToken cancellationToken);
}

/// <summary>An Estimate found by its token, tracked, and the time zone of its Provider (the day of an answer).</summary>
public sealed record PublicEstimateTarget(Estimate Estimate, string TimeZoneId);