namespace ServiceProvider.Application.Estimates;

/// <summary>Reads an Estimate of the current Provider (through the isolation filter) for the answers.</summary>
public interface IEstimateReader
{
    /// <summary>The Estimate with its Line items by Position, the Job title and the company block read live; null when it is missing or another Provider's.</summary>
    Task<EstimateDetails?> GetAsync(Guid estimateId, CancellationToken cancellationToken);
}