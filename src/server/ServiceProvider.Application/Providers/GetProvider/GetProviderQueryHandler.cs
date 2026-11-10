namespace ServiceProvider.Application.Providers.GetProvider;

/// <summary>
/// Reads a Provider's Company profile (Story 1.3, NFR8). Another Provider's id finds nothing, exactly like an id that
/// does not exist: the isolation filter in Infrastructure limits every read to the current Provider (Design Note 1.3-T5).
/// </summary>
public sealed class GetProviderQueryHandler(IProviderReader reader)
{
    /// <returns>The profile, or null for a missing or another Provider's id.</returns>
    public Task<ProviderProfile?> HandleAsync(GetProviderQuery query, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(query);

        return reader.FindAsync(query.ProviderId, cancellationToken);
    }
}