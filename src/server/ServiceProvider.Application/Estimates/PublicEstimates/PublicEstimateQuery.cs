namespace ServiceProvider.Application.Estimates.PublicEstimates;

/// <param name="Token">The token from the link, as sent: it is never logged.</param>
public sealed record PublicEstimateQuery(string Token);

/// <summary>The number the Customer's page polls.</summary>
public sealed record PublicEstimateVersion(int Version);