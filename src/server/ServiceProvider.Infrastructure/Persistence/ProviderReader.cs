using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Providers.GetProvider;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// Reads Providers through <see cref="AppDbContext"/>. No explicit check of the current Provider here:
/// the <see cref="AppDbContext.ProviderIsolationFilter"/> query filter adds it to the SQL.
/// </summary>
internal sealed class ProviderReader(AppDbContext dbContext) : IProviderReader
{
    public Task<ProviderProfile?> FindAsync(Guid providerId, CancellationToken cancellationToken) =>
        dbContext.Providers
            .AsNoTracking()
            .Where(p => p.Id == providerId)
            .Select(p => new ProviderProfile(p.Id, p.TimeZoneId, p.TrialStartedAt))
            .SingleOrDefaultAsync(cancellationToken);
}