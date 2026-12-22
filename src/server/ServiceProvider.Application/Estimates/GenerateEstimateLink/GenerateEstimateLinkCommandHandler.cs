using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Application.Estimates.GenerateEstimateLink;

/// <summary>
/// Generate link for a Draft Estimate of the signed-in Provider (Story 4.6, Design Note 4.6-T1, section 2). The order is: not
/// found, not a Draft (<c>estimate.not_draft</c> on <c>id</c>), then <c>Estimate.GenerateLink</c>; one save only when
/// something changed. A save that lost a race reads the Estimate again: a working link is the answer (a double tap), otherwise
/// changed elsewhere. No <c>version</c>: the link always shows the latest version. The clock is read once: the same moment
/// decides whether the link works in the Domain and builds <c>link</c> in every read of the answer (review of PR #426).
/// </summary>
public sealed class GenerateEstimateLinkCommandHandler(
    IEstimateRepository repository,
    IEstimateReader reader,
    TimeProvider timeProvider,
    IRealtimePublisher realtime)
{
    public async Task<GenerateEstimateLinkResult> HandleAsync(GenerateEstimateLinkCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // Through the isolation filter: a missing and another Provider's Estimate give the same answer.
        var estimate = await repository.FindAsync(command.EstimateId, cancellationToken);
        if (estimate is null)
        {
            return GenerateEstimateLinkResult.NotFound();
        }

        var utcNow = timeProvider.GetUtcNow();
        bool changed;
        try
        {
            changed = estimate.GenerateLink(utcNow);
        }
        catch (EstimateRuleException exception)
        {
            return GenerateEstimateLinkResult.Invalid([EstimateRuleErrors.From(exception.Rule)]);
        }

        if (!changed)
        {
            // The link already works: nothing to save, the answer is the Estimate as it is.
            return ToResult(await reader.GetAsync(estimate.Id, utcNow, cancellationToken));
        }

        // Only a saved link is announced (live updates T3, decision 7): the version stays, so no Customer page hears of it.
        var (save, saved) = await EstimateChange.SaveAndReadBackAsync(
            repository,
            reader,
            estimate.Id,
            utcNow,
            cancellationToken,
            () => realtime.DocumentChangedAsync(RealtimeDocumentChange.Of(estimate, DocumentChange.LinkGenerated), cancellationToken));

        return save switch
        {
            EstimateSaveResult.Saved => ToResult(saved),
            // A double tap: the other request saved its token first. Its working link is the answer; anything else is a real race.
            EstimateSaveResult.ChangedElsewhere => await ReadAfterLostSaveAsync(estimate.Id, utcNow, cancellationToken),
            _ => throw new InvalidOperationException($"Unknown {nameof(EstimateSaveResult)}: {save}."),
        };
    }

    private async Task<GenerateEstimateLinkResult> ReadAfterLostSaveAsync(Guid estimateId, DateTimeOffset utcNow, CancellationToken cancellationToken)
    {
        var current = await reader.GetAsync(estimateId, utcNow, cancellationToken);
        if (current is null)
        {
            return GenerateEstimateLinkResult.NotFound();
        }

        // No repeat: the client reads again, as for every other change.
        return current.Status == EstimateStatus.Draft && current.Link is not null
            ? GenerateEstimateLinkResult.Generated(current)
            : GenerateEstimateLinkResult.ChangedElsewhere();
    }

    // A null read back means another device deleted the Estimate right after the load or the save.
    private static GenerateEstimateLinkResult ToResult(EstimateDetails? estimate) =>
        estimate is null ? GenerateEstimateLinkResult.NotFound() : GenerateEstimateLinkResult.Generated(estimate);
}