namespace ServiceProvider.Application.Estimates.ListEstimates;

/// <summary>Port: reads the Estimates list rows (Story 4.13, Design Note 4.13-T1). Implemented in Infrastructure.</summary>
public interface IEstimateListReader
{
    /// <summary>
    /// Every Estimate of the current Provider (<see cref="Providers.ICurrentProvider"/>), of every status, by the day it was
    /// made, newest first; Estimates of the same day by number, highest first. Another Provider's Estimates are never included.
    /// </summary>
    /// <param name="cancellationToken">Cancels the read.</param>
    Task<IReadOnlyList<EstimateListItem>> ListAsync(CancellationToken cancellationToken);
}