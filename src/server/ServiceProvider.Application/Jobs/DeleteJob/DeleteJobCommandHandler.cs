using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Jobs.DeleteJob;

/// <summary>
/// Deletes a Job of the signed-in Provider with its Visits, for good (Story 3.6, Design Note 3.6-T1). The order is: Job not
/// found, then the Job rules (the status lock, then the delete guard); one save deletes the Job and its Visits. The Customer
/// is not touched.
/// </summary>
public sealed class DeleteJobCommandHandler(IJobRepository repository)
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

        repository.Remove(job);

        // No version is sent (decision D2), but the DELETE keeps the Version of the load: a save of the Job on another
        // device between the load and this save is caught by the database.
        return await repository.SaveChangesAsync(cancellationToken)
            ? JobDeleteResult.Deleted()
            : JobDeleteResult.ChangedElsewhere();
    }
}