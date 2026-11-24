namespace ServiceProvider.Application.Jobs.GetJob;

/// <param name="JobId">The Job to read; only the signed-in Provider's own Jobs are found.</param>
public sealed record GetJobQuery(Guid JobId);