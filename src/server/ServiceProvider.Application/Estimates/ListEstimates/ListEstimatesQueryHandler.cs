using ServiceProvider.Application.Providers;

namespace ServiceProvider.Application.Estimates.ListEstimates;

/// <summary>Lists every Estimate of the signed-in Provider (Story 4.13, Design Note 4.13-T1). Nothing is logged: the rows are personal data.</summary>
public sealed class ListEstimatesQueryHandler(IEstimateListReader reader, ICurrentProvider currentProvider)
{
    /// <returns>The rows, by the day made, newest first; Estimates of the same day by number, highest first (empty when there are none).</returns>
    public async Task<IReadOnlyList<EstimateListItem>> HandleAsync(ListEstimatesQuery query, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(query);

        // Every endpoint requires a token with a valid provider_id, so a missing one is a bug, not an expected outcome.
        _ = currentProvider.ProviderId
            ?? throw new InvalidOperationException("Estimates can be listed only by a signed-in Provider.");

        return await reader.ListAsync(cancellationToken);
    }
}