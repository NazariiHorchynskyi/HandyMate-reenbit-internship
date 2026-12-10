namespace ServiceProvider.Application.Estimates.CreateEstimate;

public sealed record CreateEstimateCommand(Guid JobId, IReadOnlyList<EstimateItemInput?>? Items);