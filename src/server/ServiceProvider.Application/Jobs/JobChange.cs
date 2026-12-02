namespace ServiceProvider.Application.Jobs;

/// <summary>The end shared by the Job actions that answer the whole Job: cancel, move to Active (Story 3.5) and edit (Story 3.6).</summary>
internal static class JobChange
{
    /// <summary>
    /// Saves the changed Job; a save that lost a race with another device (the Job's version changed after the load) is
    /// changed elsewhere. Otherwise the Job is read back, so the answer is what a later read returns; a Job deleted on
    /// another device between the save and the read back is not found.
    /// </summary>
    public static async Task<JobChangeResult> SaveAndReadBackAsync(IJobRepository repository, Guid jobId, CancellationToken cancellationToken)
    {
        if (!await repository.SaveChangesAsync(cancellationToken))
        {
            return JobChangeResult.ChangedElsewhere();
        }

        // Since a Job can be deleted (Story 3.6), a miss is no longer only a bug (Design Note 3.5-T1b, decision E1): another
        // device can delete the Job right after this save. The answer is the one the next read would give.
        var saved = await repository.GetAsync(jobId, cancellationToken);

        return saved is null ? JobChangeResult.NotFound() : JobChangeResult.Changed(saved);
    }
}