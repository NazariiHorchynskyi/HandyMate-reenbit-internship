using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Application.Estimates.DeleteEstimate;

/// <summary>
/// Deletes a Draft Estimate of the signed-in Provider with its Line items, for good (Story 4.4, Design Note 4.4-T1, section
/// 2). The order is: not found, a stale version (changed elsewhere), not a Draft (<c>estimate.not_draft</c> on <c>id</c>), a
/// Job with an Invoice (<c>estimate.invoiced</c> on <c>id</c>, Design Note 5.1-T1);
/// one save deletes the Estimate and its Line items; a save that lost a race is Deleted when the Estimate is gone by then, else changed elsewhere. The Provider's last number is not touched, so a number is never reused.
/// </summary>
public sealed class DeleteEstimateCommandHandler(IEstimateRepository repository, IRealtimePublisher realtime)
{
    public async Task<DeleteEstimateResult> HandleAsync(DeleteEstimateCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // Through the isolation filter: a missing, an already deleted and another Provider's Estimate give the same answer.
        var estimate = await repository.FindAsync(command.EstimateId, cancellationToken);
        if (estimate is null)
        {
            return DeleteEstimateResult.NotFound();
        }

        if (estimate.Version != command.Version)
        {
            return DeleteEstimateResult.ChangedElsewhere();
        }

        try
        {
            estimate.GuardDraft();

            // After the status, so an Approved Estimate stays estimate.not_draft (Design Note 5.1-T1).
            Estimate.GuardNotInvoiced(await repository.JobHasInvoiceAsync(estimate.JobId, cancellationToken));
        }
        catch (EstimateRuleException exception)
        {
            return DeleteEstimateResult.Invalid([EstimateRuleErrors.From(exception.Rule)]);
        }

        repository.Remove(estimate);

        // The DELETE keeps the Version of the load: a change on another device between the load and this save is caught.
        if (await repository.SaveChangesAsync(cancellationToken) == EstimateSaveResult.Saved)
        {
            // Only this save sends; a lost save that finds the Estimate gone sends nothing: the winner sent it (Story 6.7).
            await realtime.DocumentChangedAsync(
                RealtimeDocumentChange.Deleted(RealtimeDocumentKind.Estimate, estimate.Id, estimate.JobId, estimate.ProviderId), cancellationToken);
            return DeleteEstimateResult.Deleted();
        }

        // The save lost a race (the tracked entities are forgotten): when the Estimate is gone, the goal is met.
        return await repository.FindAsync(command.EstimateId, cancellationToken) is null
            ? DeleteEstimateResult.Deleted()
            : DeleteEstimateResult.ChangedElsewhere();
    }
}