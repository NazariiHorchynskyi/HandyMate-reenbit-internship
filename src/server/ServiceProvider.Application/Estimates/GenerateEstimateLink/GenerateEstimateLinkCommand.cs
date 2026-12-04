namespace ServiceProvider.Application.Estimates.GenerateEstimateLink;

/// <param name="EstimateId">The Estimate to give a link; only the signed-in Provider's own Estimates are found.</param>
public sealed record GenerateEstimateLinkCommand(Guid EstimateId);