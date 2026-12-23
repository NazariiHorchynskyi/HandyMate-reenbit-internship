using ServiceProvider.Application.Customers;
using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Jobs.CancelJob;

/// <summary>
/// Cancels a Job of the signed-in Provider (Story 3.5, Design Notes 3.5-T1a/T1b). Today comes from the Provider's saved time
/// zone. The order is: Job not found, an older version, then the Job rule (a Completed or Canceled Job is refused); one save,
/// which raises the Job's version; the Job is then read back. Nothing is sent to the Customer.
/// </summary>
public sealed class CancelJobCommandHandler(
    IJobRepository repository,
    ICustomerRepository customerRepository,
    IProviderRepository providerRepository,
    ICurrentProvider currentProvider,
    TimeProvider timeProvider)
{
    public async Task<JobChangeResult> HandleAsync(CancelJobCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // Every endpoint requires a token with a valid provider_id, so a missing one is a bug, not an expected outcome.
        var providerId = currentProvider.ProviderId
            ?? throw new InvalidOperationException("A Job can be canceled only by a signed-in Provider.");

        // The signed-in Provider's own row always exists; only a deleted account could miss it.
        var provider = await providerRepository.FindAsync(providerId, cancellationToken)
            ?? throw new InvalidOperationException("The signed-in Provider was not found.");

        // The cancel date is the Provider's day, not the server's.
        var today = JobRules.TodayIn(timeProvider.GetUtcNow(), provider.TimeZoneId);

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

        // A Customer with a Job is never deleted, so a miss is a race with the delete of the Job itself: read again.
        var customer = await customerRepository.FindAsync(job.CustomerId, cancellationToken);
        if (customer is null)
        {
            return JobChangeResult.ChangedElsewhere();
        }

        try
        {
            // The open documents keep the current details in the same save (BUG-054).
            job.Cancel(today, DocumentDetails.Of(job, customer));
        }
        catch (JobStatusRuleException exception)
        {
            return JobChangeResult.Invalid([JobStatusRuleErrors.From(exception.Rule)]);
        }

        return await JobChange.SaveAndReadBackAsync(repository, job.Id, cancellationToken);
    }
}