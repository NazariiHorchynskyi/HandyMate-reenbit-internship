using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Application.Estimates.UpdateEstimate;

/// <summary>
/// Replaces the Line items of a Draft Estimate of the signed-in Provider (Story 4.4, Design Note 4.4-T1, section 2). The
/// checks run in this order: not found, a stale version (changed elsewhere), not a Draft (<c>estimate.not_draft</c> on
/// <c>id</c>), a Job with an Invoice (<c>estimate.invoiced</c> on <c>id</c>, Design Note 5.1-T1), no Line items, too many, every Line item field, then a Taxable Line item with a tax rate of 0
/// (<c>estimate.tax_rate_required</c>). The tax and the money come from the Provider's current Settings.
/// </summary>
public sealed class UpdateEstimateCommandHandler(
    IEstimateRepository repository,
    IProviderRepository providerRepository,
    IEstimateReader reader,
    ICurrentProvider currentProvider,
    TimeProvider timeProvider,
    IRealtimePublisher realtime)
{
    public async Task<UpdateEstimateResult> HandleAsync(UpdateEstimateCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // Every endpoint requires a token with a valid provider_id, so a missing one is a bug, not an expected outcome.
        var providerId = currentProvider.ProviderId
            ?? throw new InvalidOperationException("An Estimate can be edited only by a signed-in Provider.");

        // Through the isolation filter: a missing and another Provider's Estimate give the same answer.
        var estimate = await repository.FindAsync(command.EstimateId, cancellationToken);
        if (estimate is null)
        {
            return UpdateEstimateResult.NotFound();
        }

        if (estimate.Version != command.Version)
        {
            return UpdateEstimateResult.ChangedElsewhere();
        }

        try
        {
            estimate.GuardDraft();

            // After the status, so an Approved Estimate stays estimate.not_draft (Design Note 5.1-T1).
            Estimate.GuardNotInvoiced(await repository.JobHasInvoiceAsync(estimate.JobId, cancellationToken));
        }
        catch (EstimateRuleException exception)
        {
            return UpdateEstimateResult.Invalid([EstimateRuleErrors.From(exception.Rule)]);
        }

        var errors = LineItemValidator.ValidateItems(command.Items);
        if (errors.Count > 0)
        {
            return UpdateEstimateResult.Invalid(errors);
        }

        // The signed-in Provider's own row always exists; only a deleted account could miss it.
        var provider = await providerRepository.FindAsync(providerId, cancellationToken)
            ?? throw new InvalidOperationException("The signed-in Provider was not found.");

        // Only when the item fields are valid; the Domain guards the same rule again behind this check.
        var taxErrors = LineItemValidator.ValidateTaxRate(command.Items!, provider.TaxSettings.Rate);
        if (taxErrors.Count > 0)
        {
            return UpdateEstimateResult.Invalid(taxErrors);
        }

        estimate.Update(provider, timeProvider.GetUtcNow(), [.. command.Items!.Select(EstimateChange.ToLineItem)]);

        // The saved version, sent once right after the save and before the read back (Story 6.7, live updates T1).
        var (save, saved) = await EstimateChange.SaveAndReadBackAsync(
            repository,
            reader,
            estimate.Id, cancellationToken,
            () => realtime.VersionChangedAsync(RealtimeDocumentKind.Estimate, estimate.Id, estimate.Version, cancellationToken));

        // No repeat: the client reads again, as for every other change.
        return save switch
        {
            EstimateSaveResult.Saved => saved is null ? UpdateEstimateResult.NotFound() : UpdateEstimateResult.Changed(saved),
            EstimateSaveResult.ChangedElsewhere or EstimateSaveResult.AlreadyExists => UpdateEstimateResult.ChangedElsewhere(),
            _ => throw new InvalidOperationException($"Unknown {nameof(EstimateSaveResult)}: {save}."),
        };
    }
}