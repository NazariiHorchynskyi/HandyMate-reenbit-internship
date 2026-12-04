using ServiceProvider.Application.Jobs;
using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Estimates.CreateEstimate;

/// <summary>
/// Makes the Draft Estimate of a Job (Story 4.1, Design Note 4.1-T1, section 2). The checks run in this order: the Job is
/// missing or another Provider's (not found), Canceled (<c>job.locked</c>), Completed (<c>job.completed_locked</c>), already
/// has an Estimate (<c>estimate.already_exists</c>), has an Invoice (<c>job.invoiced</c> on <c>jobId</c>, Design
/// Note 4.5-T1), no Line items, more than <see cref="EstimateRules.MaxItems"/> Line items (<c>estimate.too_many_items</c>,
/// Design Note 4.2-T1), then every Line item field at once, then a Taxable Line item with a tax rate of 0
/// (<c>estimate.tax_rate_required</c>, Design Note 4.3-T1). The Estimate stores the Provider's tax and the money.
/// </summary>
public sealed class CreateEstimateCommandHandler(
    IJobRepository jobRepository,
    IJobInvoiceReader jobInvoiceReader,
    IEstimateRepository repository,
    IProviderRepository providerRepository,
    IEstimateReader reader,
    ICurrentProvider currentProvider,
    TimeProvider timeProvider)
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

        // Through the isolation filter, with the Job's Estimate: a missing and another Provider's Job give the same answer.
        var job = await jobRepository.FindAsync(command.JobId, cancellationToken);
        if (job is null)
        {
            return CreateEstimateResult.NotFound();
        }

        if (job.Status == JobStatus.Canceled)
        {
            return CreateEstimateResult.Invalid([new EstimateError(JobErrorCodes.JobLocked, EstimateValidator.JobIdField)]);
        }

        if (job.Status == JobStatus.Completed)
        {
            return CreateEstimateResult.Invalid([new EstimateError(JobErrorCodes.CompletedLocked, EstimateValidator.JobIdField)]);
        }

        if (job.Estimate is not null)
        {
            return CreateEstimateResult.AlreadyExists();
        }

        // Only now: the Job was read through the isolation filter, so another Provider's Job never reaches the port.
        if (await jobInvoiceReader.HasInvoiceAsync(job.Id, cancellationToken))
        {
            return CreateEstimateResult.Invalid([new EstimateError(JobErrorCodes.Invoiced, EstimateValidator.JobIdField)]);
        }

        var errors = EstimateValidator.ValidateItems(command.Items);
        if (errors.Count > 0)
        {
            return CreateEstimateResult.Invalid(errors);
        }

        // Only when the item fields are valid; the Domain guards the same rule again behind this check.
        var taxErrors = EstimateValidator.ValidateTaxRate(command.Items!, provider.TaxSettings.Rate);
        if (taxErrors.Count > 0)
        {
            return CreateEstimateResult.Invalid(taxErrors);
        }

        // A Job's Customer always exists (a Customer is never deleted).
        var customer = await repository.FindCustomerAsync(job.CustomerId, cancellationToken)
            ?? throw new InvalidOperationException("The Customer of a Job was not found.");

        var estimate = Estimate.Create(
            provider,
            job,
            customer,
            timeProvider.GetUtcNow(),
            [.. command.Items!.Select(ToLineItem)]);
        repository.Add(estimate);

        // The Estimate and the Provider's new number are saved together: a failed save does not use the number.
        switch (await repository.SaveChangesAsync(cancellationToken))
        {
            case EstimateSaveResult.Saved:
                // The answer is the saved Estimate read back, as for a Job.
                var saved = await reader.GetAsync(estimate.Id, cancellationToken)
                    ?? throw new InvalidOperationException("An Estimate that was just saved could not be read back.");
                return CreateEstimateResult.Created(saved);
            case EstimateSaveResult.AlreadyExists:
                return CreateEstimateResult.AlreadyExists();
            case EstimateSaveResult.ChangedElsewhere:
                // No repeat: the client reads again, as for every other change. A double tap is the one case worth telling
                // apart: its other tap saved the Estimate of this Job, so the answer is already_exists, not a conflict.
                return await ExistsNowAsync(command.JobId, cancellationToken)
                    ? CreateEstimateResult.AlreadyExists()
                    : CreateEstimateResult.ChangedElsewhere();
            default:
                throw new InvalidOperationException("Unknown estimate save result.");
        }
    }

    // A failed save forgot what was tracked, so this reads the Job as it is now.
    private async Task<bool> ExistsNowAsync(Guid jobId, CancellationToken cancellationToken) =>
        (await jobRepository.FindAsync(jobId, cancellationToken))?.Estimate is not null;

    // The input was validated: every field is set.
    private static EstimateLineItemInput ToLineItem(EstimateItemInput? item) => new(
        item!.Name!,
        item.UnitPrice!.Value,
        item.Type!.Value,
        item.Taxable!.Value ? TaxStatus.Taxable : TaxStatus.NotTaxable,
        item.Quantity!.Value);
}