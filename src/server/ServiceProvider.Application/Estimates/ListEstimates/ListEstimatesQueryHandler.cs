using ServiceProvider.Application.Providers;

namespace ServiceProvider.Application.Estimates.ListEstimates;

/// <summary>Lists every Estimate of the signed-in Provider (Story 4.13, Design Note 4.13-T1). Nothing is logged: the rows are personal data.</summary>
public sealed class ListEstimatesQueryHandler(IEstimateListReader reader, ICurrentProvider currentProvider)
{
    /// <returns>The rows, by the day made, newest first; Estimates of the same day by number, highest first (empty when there are none).</returns>
    public async Task<IReadOnlyList<EstimateListItem>> HandleAsync(ListEstimatesQuery query, CancellationToken cancellationToken)
    {
        throw new NotImplementedException($"{reader} {currentProvider} {query} {cancellationToken}");
    }
}