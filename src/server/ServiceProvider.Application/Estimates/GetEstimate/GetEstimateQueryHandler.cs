namespace ServiceProvider.Application.Estimates.GetEstimate;

public sealed class GetEstimateQueryHandler(IEstimateReader reader)
{
    /// <returns>The Estimate; null when it is missing or another Provider's, which the answer never tells apart.</returns>
    public Task<EstimateDetails?> HandleAsync(GetEstimateQuery query, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(query);

        return reader.GetAsync(query.EstimateId, cancellationToken);
    }
}