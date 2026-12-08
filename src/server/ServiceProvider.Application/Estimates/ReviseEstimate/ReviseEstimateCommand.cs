namespace ServiceProvider.Application.Estimates.ReviseEstimate;

/// <param name="EstimateId">The Not approved Estimate to revise; only the signed-in Provider's own Estimates are found.</param>
/// <param name="Items">The full list of Line items as typed; they replace the old ones.</param>
/// <param name="Version">The <see cref="Domain.Estimates.Estimate.Version"/> the client read.</param>
public sealed record ReviseEstimateCommand(Guid EstimateId, IReadOnlyList<EstimateItemInput?>? Items, int Version);