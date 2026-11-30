namespace ServiceProvider.Application.Jobs.CancelJob;

/// <param name="JobId">The Job to cancel; only the signed-in Provider's own Jobs are found.</param>
/// <param name="Version">The <see cref="Domain.Jobs.Job.Version"/> the client read.</param>
public sealed record CancelJobCommand(Guid JobId, int Version);