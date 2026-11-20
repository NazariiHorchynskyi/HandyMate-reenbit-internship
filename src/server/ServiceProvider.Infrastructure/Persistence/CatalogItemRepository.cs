using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.CatalogItems;
using ServiceProvider.Domain.CatalogItems;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// Adds, reads, lists, changes and deletes catalog items through <see cref="AppDbContext"/> (Design Note 2.4-T1a/T1b).
/// The isolation query filter limits every read and the delete to the current Provider; the save interceptor guards the
/// saves.
/// </summary>
internal sealed class CatalogItemRepository(AppDbContext dbContext) : ICatalogItemRepository
{
    public void Add(CatalogItem item) => dbContext.CatalogItems.Add(item);

    public Task<CatalogItem?> FindAsync(Guid catalogItemId, CancellationToken cancellationToken) =>
        dbContext.CatalogItems.SingleOrDefaultAsync(item => item.Id == catalogItemId, cancellationToken);

    public Task<CatalogItemDetails?> GetAsync(Guid catalogItemId, CancellationToken cancellationToken) =>
        dbContext.CatalogItems
            .AsNoTracking()
            .Where(item => item.Id == catalogItemId)
            .Select(item => new CatalogItemDetails(item.Id, item.Name, item.UnitPrice, item.Type, item.TaxStatus, item.Version))
            .SingleOrDefaultAsync(cancellationToken);

    public async Task<IReadOnlyList<CatalogItemDetails>> ListAsync(CancellationToken cancellationToken) =>
        await dbContext.CatalogItems
            .AsNoTracking()
            .OrderBy(item => item.Name)
            .ThenBy(item => item.Id)
            .Select(item => new CatalogItemDetails(item.Id, item.Name, item.UnitPrice, item.Type, item.TaxStatus, item.Version))
            .ToListAsync(cancellationToken);

    // One statement through the isolation filter, so only the Provider's own row can match. It does not look at the
    // Version, and it does not go through the save interceptor: it writes no values, so it cannot move a row to
    // another Provider.
    public async Task<bool> DeleteAsync(Guid catalogItemId, CancellationToken cancellationToken) =>
        await dbContext.CatalogItems.Where(item => item.Id == catalogItemId).ExecuteDeleteAsync(cancellationToken) > 0;

    public async Task<bool> SaveChangesAsync(CancellationToken cancellationToken)
    {
        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
            return true;
        }
        catch (DbUpdateConcurrencyException)
        {
            // The UPDATE matched no row: the Version (a concurrency token) changed after the load. Forget the tracked
            // item, so the next load reads the row as it is now.
            dbContext.ChangeTracker.Clear();
            return false;
        }
    }
}