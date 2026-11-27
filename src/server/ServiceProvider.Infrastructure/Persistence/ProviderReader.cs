using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Providers.GetProvider;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// Reads Providers through <see cref="AppDbContext"/>. No explicit check of the current Provider here:
/// the <see cref="AppDbContext.ProviderIsolationFilter"/> query filter adds it to the SQL. The logo link is signed here
/// (no storage call for a Provider without a logo).
/// </summary>
internal sealed class ProviderReader(AppDbContext dbContext, IFileStorage fileStorage) : IProviderReader
{
    public async Task<ProviderProfile?> FindAsync(Guid providerId, CancellationToken cancellationToken)
    {
        // The whole Provider (its owned phones come with it), so the profile is built by the same mapping as the
        // onboarding and edit answers, readyToSend included, and the phones come in Position order.
        var provider = await dbContext.Providers
            .AsNoTracking()
            .SingleOrDefaultAsync(p => p.Id == providerId, cancellationToken);

        return provider is null ? null : await ProviderProfile.FromAsync(provider, fileStorage, cancellationToken);
    }

    public Task<string?> FindTimeZoneAsync(Guid providerId, CancellationToken cancellationToken) =>
        // One column: no phones and no logo link to sign.
        dbContext.Providers
            .AsNoTracking()
            .Where(p => p.Id == providerId)
            .Select(p => (string?)p.TimeZoneId)
            .SingleOrDefaultAsync(cancellationToken);
}