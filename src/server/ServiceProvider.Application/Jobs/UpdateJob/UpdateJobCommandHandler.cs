using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Jobs.UpdateJob;

/// <summary>
/// Edits the description and the address of a Job of the signed-in Provider (Story 3.6, Design Note 3.6-T1). The order
/// is: field validation (nothing loaded), Job not found, an older version, then the Job rule (a Canceled or Completed Job is
/// locked); one save, which raises the Job's version; the Job is then read back. The Customer and the Visits are not touched.
/// </summary>
public sealed class UpdateJobCommandHandler(IJobRepository repository)
{
    public async Task<JobChangeResult> HandleAsync(UpdateJobCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // Before loading: the answer to bad input does not depend on whether the Job exists.
        var errors = JobValidator.ValidateEdit(command.Description, command.Address);
        if (errors.Count > 0)
        {
            return JobChangeResult.Invalid(errors);
        }

        // Through the isolation filter: a missing and another Provider's Job give the same answer.
        var job = await repository.FindAsync(command.JobId, cancellationToken);
        if (job is null)
        {
            return JobChangeResult.NotFound();
        }

        // Before the rule, as the status actions: a screen that missed a change reloads and sees the Job as it is.
        if (job.Version != command.Version)
        {
            return JobChangeResult.ChangedElsewhere();
        }

        try
        {
            job.Update(command.Description!, command.Address);
        }
        catch (JobRuleException exception)
        {
            return JobChangeResult.Invalid([JobRuleErrors.From(exception.Rule)]);
        }

        return await JobChange.SaveAndReadBackAsync(repository, job.Id, cancellationToken);
    }
}