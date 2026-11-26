namespace ServiceProvider.Application.Jobs;

/// <summary>The end shared by the cancel and move to Active handlers (Story 3.5).</summary>
internal static class JobStatusChange
{
    /// <summary>
    /// Saves the changed Job; a save that lost a race with another device (the Job's version changed after the load) is
    /// changed elsewhere. Otherwise the Job is read back, so the answer is what a later read returns.
    /// </summary>
    public static async Task<JobStatusChangeResult> SaveAndReadBackAsync(IJobRepository repository, Guid jobId, CancellationToken cancellationToken)
    {
        if (!await repository.SaveChangesAsync(cancellationToken))
        {
            return JobStatusChangeResult.ChangedElsewhere();
        }

        // Design Note 3.5-T1b, decision E1: a Job that was just saved is always there, so a miss is a bug.
        var saved = await repository.GetAsync(jobId, cancellationToken)
            ?? throw new InvalidOperationException("A Job that was just saved could not be read back.");

        return JobStatusChangeResult.Changed(saved);
    }
}