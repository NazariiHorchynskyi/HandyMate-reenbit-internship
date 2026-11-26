namespace ServiceProvider.Application.Jobs.MoveToActive;

/// <param name="JobId">The Job to move back to Active; only the signed-in Provider's own Jobs are found.</param>
/// <param name="Version">The <see cref="Domain.Jobs.Job.Version"/> the client read.</param>
public sealed record MoveToActiveCommand(Guid JobId, int Version);