using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Application.Estimates.ReviseEstimate;

/// <summary>
/// Revises a Not approved Estimate of the signed-in Provider (Story 4.11, Design Note 4.11-T1, section 2): its Line items are
/// replaced with the rules of an edit and it becomes a Draft with its link working for a new 7 days. The checks run in this
/// order: not found, a stale version (changed elsewhere), not Not approved (<c>estimate.not_revisable</c> on <c>id</c>), a Job
/// with an Invoice (<c>estimate.invoiced</c> on <c>id</c>, Design Note 5.1-T1), no Line items, too many, every Line item field, then a Taxable Line item with a tax rate of 0 (<c>estimate.tax_rate_required</c>).
/// The tax and the money come from the Provider's current Settings. The clock is read once, and that moment also decides the
/// link in the read back.
/// </summary>
public sealed class ReviseEstimateCommandHandler(
    IEstimateRepository repository,
    IProviderRepository providerRepository,
    IEstimateReader reader,
    ICurrentProvider currentProvider,
    TimeProvider timeProvider,
    IRealtimePublisher realtime)
{
    public async Task<ReviseEstimateResult> HandleAsync(ReviseEstimateCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // Every endpoint requires a token with a valid provider_id, so a missing one is a bug, not an expected outcome.
        var providerId = currentProvider.ProviderId
            ?? throw new InvalidOperationException("An Estimate can be revised only by a signed-in Provider.");

        // Through the isolation filter: a missing and another Provider's Estimate give the same answer.
        var estimate = await repository.FindAsync(command.EstimateId, cancellationToken);
        if (estimate is null)
        {
            return ReviseEstimateResult.NotFound();
        }

        // Before the status, as the edit and the delete: a new answer or a Cancel raised the version, so the screen reloads first.
        if (estimate.Version != command.Version)
        {
            return ReviseEstimateResult.ChangedElsewhere();
        }

        try
        {
            estimate.GuardRevisable();

            // After the status, so an Estimate that is not Not approved stays estimate.not_revisable (Design Note 5.1-T1).
            Estimate.GuardNotInvoiced(await repository.JobHasInvoiceAsync(estimate.JobId, cancellationToken));
        }
        catch (EstimateRuleException exception)
        {
            return ReviseEstimateResult.Invalid([EstimateRuleErrors.From(exception.Rule)]);
        }

        var errors = LineItemValidator.ValidateItems(command.Items);
        if (errors.Count > 0)
        {
            return ReviseEstimateResult.Invalid(errors);
        }

        // The signed-in Provider's own row always exists; only a deleted account could miss it.
        var provider = await providerRepository.FindAsync(providerId, cancellationToken)
            ?? throw new InvalidOperationException("The signed-in Provider was not found.");

        // Only when the item fields are valid; the Domain guards the same rule again behind this check.
        var taxErrors = LineItemValidator.ValidateTaxRate(command.Items!, provider.TaxSettings.Rate);
        if (taxErrors.Count > 0)
        {
            return ReviseEstimateResult.Invalid(taxErrors);
        }

        var utcNow = timeProvider.GetUtcNow();
        estimate.Revise(provider, utcNow, [.. command.Items!.Select(EstimateChange.ToLineItem)]);

        // The saved version, sent once right after the save and before the read back (Story 6.7, live updates T1).
        var (save, saved) = await EstimateChange.SaveAndReadBackAsync(
            repository,
            reader,
            estimate.Id, utcNow, cancellationToken,
            () => realtime.VersionChangedAsync(RealtimeDocumentKind.Estimate, estimate.Id, estimate.Version, cancellationToken));

        // No repeat: the client reads again, as for every other change.
        return save switch
        {
            EstimateSaveResult.Saved => saved is null ? ReviseEstimateResult.NotFound() : ReviseEstimateResult.Changed(saved),
            EstimateSaveResult.ChangedElsewhere or EstimateSaveResult.AlreadyExists => ReviseEstimateResult.ChangedElsewhere(),
            _ => throw new InvalidOperationException($"Unknown {nameof(EstimateSaveResult)}: {save}."),
        };
    }
}