using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Application.Invoices.PublicInvoices;

/// <summary>
/// The one place for the answers of the Invoice's Customer link (Story 5.9, Design Note 5.9-T1, section 2), so the document and the
/// version give the same 404 and 410. The checks run in this order, with the clock read once: the shape of the token (no database
/// call), the Invoice by token, Canceled (410, no data), Paid or Rejected (shown whatever the expiry), then a Pending one needs a working link.
/// </summary>
public sealed class PublicInvoiceQueryHandler(IPublicInvoiceReader reader, TimeProvider timeProvider)
{
    public Task<PublicInvoiceResult<PublicInvoiceView>> GetDocumentAsync(PublicInvoiceQuery query, CancellationToken cancellationToken) =>
        ReadAsync<PublicInvoiceView>(
            query,
            async token =>
            {
                var record = await reader.FindAsync(token, cancellationToken);
                return record is null ? null : new Found<PublicInvoiceView>(record.Status, record.LinkExpiresAt, record.View);
            });

    public Task<PublicInvoiceResult<PublicInvoiceVersion>> GetVersionAsync(PublicInvoiceQuery query, CancellationToken cancellationToken) =>
        ReadAsync<PublicInvoiceVersion>(
            query,
            async token =>
            {
                var state = await reader.FindStateAsync(token, cancellationToken);
                return state is null ? null : new Found<PublicInvoiceVersion>(state.Status, state.LinkExpiresAt, new PublicInvoiceVersion(state.Version));
            });

    /// <summary>
    /// The Invoice a Customer hub connection may watch (Story 6.7, live updates T1, section 2): the same checks as the version, so the
    /// hub and <c>/version</c> never disagree. Null for anything the version would not answer with 200.
    /// </summary>
    public async Task<Guid?> FindWatchTargetAsync(PublicInvoiceQuery query, CancellationToken cancellationToken)
    {
        var result = await ReadAsync<PublicInvoiceState>(
            query,
            async token =>
            {
                var state = await reader.FindStateAsync(token, cancellationToken);
                return state is null ? null : new Found<PublicInvoiceState>(state.Status, state.LinkExpiresAt, state);
            });
        return result.Outcome == PublicInvoiceOutcome.Found ? result.Value!.Id : null;
    }

    // The one flow of both routes: the clock once, the shape of the token (no database call), the lookup, then the checks.
    private async Task<PublicInvoiceResult<T>> ReadAsync<T>(PublicInvoiceQuery query, Func<string, Task<Found<T>?>> find)
        where T : class
    {
        ArgumentNullException.ThrowIfNull(query);

        var now = timeProvider.GetUtcNow();
        if (!DocumentLinkToken.IsWellFormed(query.Token))
        {
            return PublicInvoiceResult.LinkExpired<T>();
        }

        var found = await find(query.Token);
        if (found is null)
        {
            return PublicInvoiceResult.LinkExpired<T>();
        }

        return CheckLink(found.Status, found.LinkExpiresAt, now) switch
        {
            PublicInvoiceOutcome.Canceled => PublicInvoiceResult.Canceled<T>(),
            PublicInvoiceOutcome.LinkExpired => PublicInvoiceResult.LinkExpired<T>(),
            _ => PublicInvoiceResult.Found(found.Value),
        };
    }

    /// <summary>
    /// The checks of an Invoice found by its token, shared with the Customer's Pay: Canceled first, then Paid or Rejected is open
    /// whatever the expiry says; only a Pending one needs a working link.
    /// </summary>
    internal static PublicInvoiceOutcome CheckLink(InvoiceStatus status, DateTimeOffset? linkExpiresAt, DateTimeOffset now)
    {
        if (status == InvoiceStatus.Canceled)
        {
            return PublicInvoiceOutcome.Canceled;
        }

        return status == InvoiceStatus.Pending && !DocumentRules.IsLinkWorking(linkExpiresAt, now)
            ? PublicInvoiceOutcome.LinkExpired
            : PublicInvoiceOutcome.Found;
    }

    private sealed record Found<T>(InvoiceStatus Status, DateTimeOffset? LinkExpiresAt, T Value);
}