using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Jobs;

/// <summary>The end shared by the Job actions that answer the whole Job: cancel, move to Active (Story 3.5) and edit (Story 3.6).</summary>
internal static class JobChange
{
    /// <summary>
    /// Saves the changed Job; a save that lost a race with another device (the Job's version changed after the load) is
    /// changed elsewhere. Otherwise the Job is read back, so the answer is what a later read returns; a Job deleted on
    /// another device between the save and the read back is not found. <paramref name="afterSave"/> runs once, only after a save
    /// that won and before the read back (the live-update hints of Story 6.7); the edit of a Job passes none.
    /// </summary>
    public static async Task<JobChangeResult> SaveAndReadBackAsync(
        IJobRepository repository,
        Guid jobId,
        CancellationToken cancellationToken,
        Func<Task>? afterSave = null)
    {
        if (!await repository.SaveChangesAsync(cancellationToken))
        {
            return JobChangeResult.ChangedElsewhere();
        }

        if (afterSave is not null)
        {
            await afterSave();
        }

        // Since a Job can be deleted (Story 3.6), a miss is no longer only a bug (Design Note 3.5-T1b, decision E1): another
        // device can delete the Job right after this save. The answer is the one the next read would give.
        var saved = await repository.GetAsync(jobId, cancellationToken);

        return saved is null ? JobChangeResult.NotFound() : JobChangeResult.Changed(saved);
    }
}

/// <summary>
/// The versions of a Job's Estimate and Invoice taken before a Job action (Story 6.7, live updates T1, section 2), so after the
/// save one <c>VersionChanged</c> goes for each document whose version the action raised, and none for one it kept (a Paid Invoice).
/// </summary>
internal sealed record JobDocumentVersions(int? EstimateVersion, int? InvoiceVersion)
{
    public static JobDocumentVersions Of(Job job)
    {
        ArgumentNullException.ThrowIfNull(job);
        return new JobDocumentVersions(job.Estimate?.Version, job.Invoice?.Version);
    }

    public async Task PublishChangesAsync(Job job, DocumentChange change, IRealtimePublisher realtime, CancellationToken cancellationToken)
    {
        // Live updates T3, step 2: the change is not sent yet; the build sends it.
        _ = change;
        ArgumentNullException.ThrowIfNull(job);
        ArgumentNullException.ThrowIfNull(realtime);

        // Started together, so a stalled send delays the answer once, not once for each hint.
        var hints = new List<Task>(2);

        if (job.Estimate is { } estimate && estimate.Version != EstimateVersion)
        {
            hints.Add(realtime.VersionChangedAsync(RealtimeDocumentKind.Estimate, estimate.Id, estimate.Version, cancellationToken));
        }

        if (job.Invoice is { } invoice && invoice.Version != InvoiceVersion)
        {
            hints.Add(realtime.VersionChangedAsync(RealtimeDocumentKind.Invoice, invoice.Id, invoice.Version, cancellationToken));
        }

        await Task.WhenAll(hints);
    }
}