namespace ServiceProvider.Application.Jobs.DeleteJob;

/// <param name="JobId">
/// The Job to delete; only the signed-in Provider's own Jobs are found. No version (Design Note 3.6-T1, decision D2), as the
/// Visit and My Items deletes.
/// </param>
public sealed record DeleteJobCommand(Guid JobId);