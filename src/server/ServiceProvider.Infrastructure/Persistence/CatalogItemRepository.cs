using ServiceProvider.Application.CatalogItems;
using ServiceProvider.Domain.CatalogItems;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// Adds, reads, lists, changes and deletes catalog items through <see cref="AppDbContext"/> (Design Note 2.4-T1a/T1b).
/// The isolation query filter limits every read and the delete to the current Provider; the save interceptor guards the
/// saves.
/// </summary>
/// <remarks>
/// Stub (2.4-T1a): registered so the controller can be created and answer <c>501</c>. 2.4-T1b takes
/// <see cref="AppDbContext"/> in the constructor and implements the methods, with the <c>DbSet</c>, the configuration and
/// the migration.
/// </remarks>
internal sealed class CatalogItemRepository : ICatalogItemRepository
{
    public void Add(CatalogItem item) => throw new NotImplementedException();

    public Task<CatalogItem?> FindAsync(Guid catalogItemId, CancellationToken cancellationToken) => throw new NotImplementedException();

    public Task<CatalogItemDetails?> GetAsync(Guid catalogItemId, CancellationToken cancellationToken) => throw new NotImplementedException();

    public Task<IReadOnlyList<CatalogItemDetails>> ListAsync(CancellationToken cancellationToken) => throw new NotImplementedException();

    public Task<bool> DeleteAsync(Guid catalogItemId, CancellationToken cancellationToken) => throw new NotImplementedException();

    public Task<bool> SaveChangesAsync(CancellationToken cancellationToken) => throw new NotImplementedException();
}