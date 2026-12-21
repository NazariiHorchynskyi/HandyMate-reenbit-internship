using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Jobs.MoveToActive;

/// <summary>
/// Moves a Canceled Job of the signed-in Provider back to Active (Story 3.5, Design Notes 3.5-T1a/T1b). The order is: Job not
/// found, an older version, then the Job rule (only a Canceled Job moves); one save, which raises the Job's version; the Job
/// is then read back.
/// </summary>
public sealed class MoveToActiveCommandHandler(IJobRepository repository, IRealtimePublisher realtime)
{
    public async Task<JobChangeResult> HandleAsync(MoveToActiveCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // Through the isolation filter: a missing and another Provider's Job give the same answer.
        var job = await repository.FindAsync(command.JobId, cancellationToken);
        if (job is null)
        {
            return JobChangeResult.NotFound();
        }

        // Before the rule (Design Note 3.5-T1a, decision D1): a screen that missed a change reloads and sees the Job as it is.
        if (job.Version != command.Version)
        {
            return JobChangeResult.ChangedElsewhere();
        }

        var before = JobDocumentVersions.Of(job);

        try
        {
            job.MoveToActive();
        }
        catch (JobStatusRuleException exception)
        {
            return JobChangeResult.Invalid([JobStatusRuleErrors.From(exception.Rule)]);
        }

        // One VersionChanged per document whose version the change raised, only after a save that won (Story 6.7).
        return await JobChange.SaveAndReadBackAsync(
            repository,
            job.Id,
            cancellationToken,
            () => before.PublishChangesAsync(job, DocumentChange.MovedToActive, realtime, cancellationToken));
    }
}