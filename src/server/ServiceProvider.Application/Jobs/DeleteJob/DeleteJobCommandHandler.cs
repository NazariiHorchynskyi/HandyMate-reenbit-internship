using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Jobs.DeleteJob;

/// <summary>
/// Deletes a Job of the signed-in Provider with its Visits, for good (Story 3.6, Design Note 3.6-T1). The order is: Job not
/// found, then the Job rules (the status lock, then the delete guard); one save deletes the Job and its Visits. The Customer
/// is not touched.
/// </summary>
public sealed class DeleteJobCommandHandler(IJobRepository repository, IRealtimePublisher realtime)
{
    public async Task<JobDeleteResult> HandleAsync(DeleteJobCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // Through the isolation filter: a missing, an already deleted and another Provider's Job give the same answer.
        var job = await repository.FindAsync(command.JobId, cancellationToken);
        if (job is null)
        {
            return JobDeleteResult.NotFound();
        }

        try
        {
            job.GuardDelete();
        }
        catch (JobRuleException exception)
        {
            return JobDeleteResult.Invalid([JobRuleErrors.From(exception.Rule)]);
        }

        // Taken before the remove: the Draft Estimate or the Pending Invoice that goes with the Job (Story 6.7).
        var estimateId = job.Estimate?.Id;
        var invoiceId = job.Invoice?.Id;

        repository.Remove(job);

        // No version is sent (decision D2), but the DELETE keeps the Version of the load: a save of the Job on another
        // device between the load and this save is caught by the database.
        if (!await repository.SaveChangesAsync(cancellationToken))
        {
            return JobDeleteResult.ChangedElsewhere();
        }

        // A Customer page open on a document of the Job learns it is gone: a VersionChanged with no version.
        if (estimateId is { } deletedEstimate)
        {
            await realtime.VersionChangedAsync(RealtimeDocumentKind.Estimate, deletedEstimate, null, cancellationToken);
        }

        if (invoiceId is { } deletedInvoice)
        {
            await realtime.VersionChangedAsync(RealtimeDocumentKind.Invoice, deletedInvoice, null, cancellationToken);
        }

        return JobDeleteResult.Deleted();
    }
}