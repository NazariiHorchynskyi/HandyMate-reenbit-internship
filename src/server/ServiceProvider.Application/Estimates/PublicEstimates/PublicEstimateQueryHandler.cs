namespace ServiceProvider.Application.Estimates.PublicEstimates;

/// <summary>
/// The one place for the answers of the Customer's link (Story 4.7, Design Note 4.7-T1, section 2), so the document and the
/// version give the same 404 and 410. Stub: the tests fail until it is written.
/// </summary>
public sealed class PublicEstimateQueryHandler(IPublicEstimateReader reader, TimeProvider timeProvider)
{
    public Task<PublicEstimateResult<PublicEstimateView>> GetDocumentAsync(PublicEstimateQuery query, CancellationToken cancellationToken) =>
        throw new NotImplementedException($"{reader} {timeProvider} {query} {cancellationToken}");

    public Task<PublicEstimateResult<PublicEstimateVersion>> GetVersionAsync(PublicEstimateQuery query, CancellationToken cancellationToken) =>
        throw new NotImplementedException($"{reader} {timeProvider} {query} {cancellationToken}");
}