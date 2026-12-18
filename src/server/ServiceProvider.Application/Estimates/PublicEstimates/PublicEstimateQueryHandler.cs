using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Application.Estimates.PublicEstimates;

/// <summary>
/// The one place for the answers of the Customer's link (Story 4.7, Design Note 4.7-T1, section 2), so the document and the
/// version give the same 404 and 410. The checks run in this order, with the clock read once: the shape of the token (no database
/// call), the Estimate by token, Canceled (410, no data), answered (shown whatever the expiry), then a Draft needs a working link.
/// </summary>
public sealed class PublicEstimateQueryHandler(IPublicEstimateReader reader, TimeProvider timeProvider)
{
    public Task<PublicEstimateResult<PublicEstimateView>> GetDocumentAsync(PublicEstimateQuery query, CancellationToken cancellationToken) =>
        ReadAsync<PublicEstimateView>(
            query,
            async token =>
            {
                var record = await reader.FindAsync(token, cancellationToken);
                return record is null ? null : new Found<PublicEstimateView>(record.Status, record.LinkExpiresAt, record.View);
            });

    public Task<PublicEstimateResult<PublicEstimateVersion>> GetVersionAsync(PublicEstimateQuery query, CancellationToken cancellationToken) =>
        ReadAsync<PublicEstimateVersion>(
            query,
            async token =>
            {
                var state = await reader.FindStateAsync(token, cancellationToken);
                return state is null ? null : new Found<PublicEstimateVersion>(state.Status, state.LinkExpiresAt, new PublicEstimateVersion(state.Version));
            });

    /// <summary>
    /// The Estimate a Customer hub connection may watch (Story 6.7, live updates T1, section 2): the same checks as the version, so the
    /// hub and <c>/version</c> never disagree. Null for anything the version would not answer with 200.
    /// </summary>
    public async Task<Guid?> FindWatchTargetAsync(PublicEstimateQuery query, CancellationToken cancellationToken)
    {
        var result = await ReadAsync<PublicEstimateState>(
            query,
            async token =>
            {
                var state = await reader.FindStateAsync(token, cancellationToken);
                return state is null ? null : new Found<PublicEstimateState>(state.Status, state.LinkExpiresAt, state);
            });
        return result.Outcome == PublicEstimateOutcome.Found ? result.Value!.Id : null;
    }

    // The one flow of both routes: the clock once, the shape of the token (no database call), the lookup, then the checks.
    private async Task<PublicEstimateResult<T>> ReadAsync<T>(PublicEstimateQuery query, Func<string, Task<Found<T>?>> find)
        where T : class
    {
        ArgumentNullException.ThrowIfNull(query);

        var now = timeProvider.GetUtcNow();
        if (!DocumentLinkToken.IsWellFormed(query.Token))
        {
            return PublicEstimateResult.LinkExpired<T>();
        }

        var found = await find(query.Token);
        return found is null
            ? PublicEstimateResult.LinkExpired<T>()
            : Check(found.Status, found.LinkExpiresAt, now, found.Value);
    }

    /// <summary>
    /// The checks of an Estimate found by its token, shared with the Customer's answer (Design Note 4.8-T1): Canceled first, then
    /// an answer (Approved or Not approved) is open whatever the expiry says; only a Draft needs a working link.
    /// </summary>
    internal static PublicEstimateOutcome CheckLink(EstimateStatus status, DateTimeOffset? linkExpiresAt, DateTimeOffset now)
    {
        if (status == EstimateStatus.Canceled)
        {
            return PublicEstimateOutcome.Canceled;
        }

        return status == EstimateStatus.Draft && !DocumentRules.IsLinkWorking(linkExpiresAt, now)
            ? PublicEstimateOutcome.LinkExpired
            : PublicEstimateOutcome.Found;
    }

    private static PublicEstimateResult<T> Check<T>(EstimateStatus status, DateTimeOffset? linkExpiresAt, DateTimeOffset now, T value)
        where T : class =>
        CheckLink(status, linkExpiresAt, now) switch
        {
            PublicEstimateOutcome.Canceled => PublicEstimateResult.Canceled<T>(),
            PublicEstimateOutcome.LinkExpired => PublicEstimateResult.LinkExpired<T>(),
            _ => PublicEstimateResult.Found(value),
        };

    private sealed record Found<T>(EstimateStatus Status, DateTimeOffset? LinkExpiresAt, T Value);
}