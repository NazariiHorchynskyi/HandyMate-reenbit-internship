using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Providers.GetProvider;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Home.GetHome;

/// <summary>
/// Reads the Home screen answer of the signed-in Provider (Story 3.8, Design Note 3.8-T1). The handler owns "now": the
/// clock and the Provider's time zone give the local now (<see cref="JobRules.NowIn"/>), and the reader owns the rule of
/// the window. Nothing is logged: the Visits are personal data.
/// </summary>
public sealed class GetHomeQueryHandler(
    IHomeReader reader,
    IProviderReader providerReader,
    ICurrentProvider currentProvider,
    TimeProvider timeProvider)
{
    /// <returns>The reader's data: today, the business name, whether any Job exists and the upcoming Visits.</returns>
    public async Task<HomeData> HandleAsync(GetHomeQuery query, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(query);

        // Every endpoint requires a token with a valid provider_id, so a missing one is a bug, not an expected outcome.
        var providerId = currentProvider.ProviderId
            ?? throw new InvalidOperationException("Home can be read only by a signed-in Provider.");

        // The signed-in Provider's own row always exists; only a deleted account could miss it.
        var timeZoneId = await providerReader.FindTimeZoneAsync(providerId, cancellationToken)
            ?? throw new InvalidOperationException("The signed-in Provider was not found.");

        var localNow = JobRules.NowIn(timeProvider.GetUtcNow(), timeZoneId);

        return await reader.GetAsync(localNow, cancellationToken);
    }
}