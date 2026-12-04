namespace ServiceProvider.Application.Estimates.DeleteEstimate;

/// <param name="EstimateId">The Estimate to delete; only the signed-in Provider's own Estimates are found.</param>
/// <param name="Version">The <see cref="Domain.Estimates.Estimate.Version"/> the client read.</param>
public sealed record DeleteEstimateCommand(Guid EstimateId, int Version);