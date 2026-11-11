using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// Loads and saves Providers through <see cref="AppDbContext"/>. No explicit check of the current Provider here: the
/// <see cref="AppDbContext.ProviderIsolationFilter"/> query filter limits the load, and
/// <see cref="ProviderIsolationSaveChangesInterceptor"/> guards the save.
/// </summary>
internal sealed class ProviderRepository(AppDbContext dbContext) : IProviderRepository
{
    public Task<Provider?> FindAsync(Guid providerId, CancellationToken cancellationToken) =>
        dbContext.Providers.SingleOrDefaultAsync(p => p.Id == providerId, cancellationToken);

    public async Task<bool> SaveChangesAsync(CancellationToken cancellationToken)
    {
        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
            return true;
        }
        catch (DbUpdateConcurrencyException)
        {
            // The UPDATE matched no row: the Version (a concurrency token) changed after the load.
            ForgetLoaded();
            return false;
        }
        catch (DbUpdateException) when (!cancellationToken.IsCancellationRequested)
        {
            // The same race can fail another command first: two saves that both add the phone at a Position the
            // loaded Provider did not have yet both INSERT the same (ProviderId, Position) key, and the second one breaks
            // the primary key before its Provider UPDATE runs. Nothing is saved (the save is one transaction); it is a
            // conflict only when another save did change the Provider.
            if (!await IsChangedElsewhereAsync(cancellationToken))
            {
                throw;
            }

            ForgetLoaded();
            return false;
        }
    }

    private async Task<bool> IsChangedElsewhereAsync(CancellationToken cancellationToken)
    {
        foreach (var entry in dbContext.ChangeTracker.Entries<Provider>().Where(e => e.State == EntityState.Modified))
        {
            var loadedVersion = entry.Property(p => p.Version).OriginalValue;
            var savedVersion = await dbContext.Providers
                .AsNoTracking()
                .Where(p => p.Id == entry.Entity.Id)
                .Select(p => (int?)p.Version)
                .SingleOrDefaultAsync(cancellationToken);

            if (savedVersion != loadedVersion)
            {
                return true;
            }
        }

        return false;
    }

    // The tracked Provider is out of date: forget it, so the next load reads the row as it is now instead of returning
    // the tracked copy.
    private void ForgetLoaded() => dbContext.ChangeTracker.Clear();
}