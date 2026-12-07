namespace ServiceProvider.Application.Estimates.PublicEstimates;

/// <summary>
/// Reads an Estimate by the token of its link, for the Customer who has no account (Story 4.7, Design Note 4.7-T1). There is no
/// current Provider, so this is the one place that ignores the Provider isolation filter: it starts from the token and returns
/// small models that hold only what the Customer's page needs.
/// </summary>
public interface IPublicEstimateReader
{
    /// <summary>The Estimate with its Line items, the live Job title and the live company block; null when no Estimate has the token (also a deleted one). The match is exact, also in case.</summary>
    Task<PublicEstimateRecord?> FindAsync(string token, CancellationToken cancellationToken);

    /// <summary>Only the state the checks and the version poll need; null when no Estimate has the token.</summary>
    Task<PublicEstimateState?> FindStateAsync(string token, CancellationToken cancellationToken);
}