using ServiceProvider.Application.Customers;
using ServiceProvider.Application.Jobs;
using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Estimates.CreateEstimate;

/// <summary>
/// Makes the Draft Estimate of a Job (Story 4.1, Design Note 4.1-T1, section 2). The checks run in this order: the Job is
/// missing or another Provider's (not found), Canceled (<c>job.locked</c>), Completed (<c>job.completed_locked</c>), already
/// has an Estimate (<c>estimate.already_exists</c>), has an Invoice (<c>job.invoiced</c> on <c>jobId</c>, Design
/// Note 4.5-T1; a lost save that finds an Invoice on the Job answers the same, Story 5.2), no Line items, more than <see cref="EstimateRules.MaxItems"/> Line items (<c>estimate.too_many_items</c>,
/// Design Note 4.2-T1), then every Line item field at once, then a Taxable Line item with a tax rate of 0
/// (<c>estimate.tax_rate_required</c>, Design Note 4.3-T1). The Estimate stores the Provider's tax and the money.
/// </summary>
public sealed class CreateEstimateCommandHandler(
    IJobRepository jobRepository,
    IEstimateRepository repository,
    ICustomerRepository customerRepository,
    IProviderRepository providerRepository,
    IEstimateReader reader,
    ICurrentProvider currentProvider,
    TimeProvider timeProvider,
    IRealtimePublisher realtime)
{
    public async Task<CreateEstimateResult> HandleAsync(CreateEstimateCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // Every endpoint requires a token with a valid provider_id, so a missing one is a bug, not an expected outcome.
        var providerId = currentProvider.ProviderId
            ?? throw new InvalidOperationException("An Estimate can be made only by a signed-in Provider.");

        // The signed-in Provider's own row always exists; only a deleted account could miss it.
        var provider = await providerRepository.FindAsync(providerId, cancellationToken)
            ?? throw new InvalidOperationException("The signed-in Provider was not found.");

        // Through the isolation filter, with the Job's Estimate and Invoice: a missing and another Provider's Job give the same answer.
        var job = await jobRepository.FindAsync(command.JobId, cancellationToken);
        if (job is null)
        {
            return CreateEstimateResult.NotFound();
        }

        if (job.Status == JobStatus.Canceled)
        {
            return CreateEstimateResult.Invalid([new EstimateError(JobErrorCodes.JobLocked, LineItemValidator.JobIdField)]);
        }

        if (job.Status == JobStatus.Completed)
        {
            return CreateEstimateResult.Invalid([new EstimateError(JobErrorCodes.CompletedLocked, LineItemValidator.JobIdField)]);
        }

        if (job.Estimate is not null)
        {
            return CreateEstimateResult.AlreadyExists();
        }

        if (job.Invoice is not null)
        {
            return CreateEstimateResult.Invalid([new EstimateError(JobErrorCodes.Invoiced, LineItemValidator.JobIdField)]);
        }

        var errors = LineItemValidator.ValidateItems(command.Items);
        if (errors.Count > 0)
        {
            return CreateEstimateResult.Invalid(errors);
        }

        // Only when the item fields are valid; the Domain guards the same rule again behind this check.
        var taxErrors = LineItemValidator.ValidateTaxRate(command.Items!, provider.TaxSettings.Rate);
        if (taxErrors.Count > 0)
        {
            return CreateEstimateResult.Invalid(taxErrors);
        }

        // A Job's Customer always exists (a Customer is never deleted).
        var customer = await customerRepository.FindAsync(job.CustomerId, cancellationToken)
            ?? throw new InvalidOperationException("The Customer of a Job was not found.");

        var estimate = Estimate.Create(
            provider,
            job,
            customer,
            timeProvider.GetUtcNow(),
            [.. command.Items!.Select(EstimateChange.ToLineItem)]);
        repository.Add(estimate);

        // The save also checks the Job's Version without raising it: a Job canceled, completed or edited meanwhile refuses it (Story 5.2, decision H).
        jobRepository.GuardVersion(job);

        // The Estimate and the Provider's new number are saved together: a failed save does not use the number.
        // A saved Estimate is announced once, before the read back (live updates T3): the Provider's other screens read it.
        var (save, saved) = await EstimateChange.SaveAndReadBackAsync(
            repository,
            reader,
            estimate.Id,
            cancellationToken,
            () => realtime.DocumentChangedAsync(RealtimeDocumentChange.Of(estimate, DocumentChange.Created), cancellationToken));
        switch (save)
        {
            case EstimateSaveResult.Saved:
                // The answer is the saved Estimate read back, as for a Job.
                return CreateEstimateResult.Created(
                    saved ?? throw new InvalidOperationException("An Estimate that was just saved could not be read back."));
            case EstimateSaveResult.AlreadyExists:
                return CreateEstimateResult.AlreadyExists();
            case EstimateSaveResult.ChangedElsewhere:
                // No repeat: the client reads again, as for every other change. Two cases are worth telling apart: an Invoice
                // saved meanwhile (Story 5.2: the Job has one now, so job.invoiced, as when it was there before), and a double
                // tap, whose other tap saved the Estimate of this Job (already_exists, not a conflict).
                return await ExplainLostSaveAsync(command.JobId, cancellationToken);
            default:
                throw new InvalidOperationException("Unknown estimate save result.");
        }
    }

    // A failed save forgot what was tracked, so this reads the Job as it is now (with its Estimate and Invoice).
    private async Task<CreateEstimateResult> ExplainLostSaveAsync(Guid jobId, CancellationToken cancellationToken)
    {
        var job = await jobRepository.FindAsync(jobId, cancellationToken);

        // The Job changed after it was read (decision H): gone, or locked meanwhile, before the Invoice and the Estimate.
        if (job is null)
        {
            return CreateEstimateResult.NotFound();
        }

        if (job.Status == JobStatus.Canceled)
        {
            return CreateEstimateResult.Invalid([new EstimateError(JobErrorCodes.JobLocked, LineItemValidator.JobIdField)]);
        }

        if (job.Status == JobStatus.Completed)
        {
            return CreateEstimateResult.Invalid([new EstimateError(JobErrorCodes.CompletedLocked, LineItemValidator.JobIdField)]);
        }

        if (job.Invoice is not null)
        {
            return CreateEstimateResult.Invalid([new EstimateError(JobErrorCodes.Invoiced, LineItemValidator.JobIdField)]);
        }

        return job.Estimate is not null
            ? CreateEstimateResult.AlreadyExists()
            : CreateEstimateResult.ChangedElsewhere();
    }
}