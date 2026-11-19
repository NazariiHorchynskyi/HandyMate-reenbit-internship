using ServiceProvider.Domain.CatalogItems;

namespace ServiceProvider.Application.CatalogItems;

/// <summary>
/// Port: adds, reads, lists, changes and deletes the current Provider's catalog items (<see cref="Providers.ICurrentProvider"/>).
/// Another Provider's item is never found, exactly like a missing one. Implemented in Infrastructure.
/// </summary>
public interface ICatalogItemRepository
{
    /// <summary>Adds a new item; it is written by the next <see cref="SaveChangesAsync"/>.</summary>
    void Add(CatalogItem item);

    /// <summary>The item, tracked for a change, or null when it does not exist or belongs to another Provider.</summary>
    Task<CatalogItem?> FindAsync(Guid catalogItemId, CancellationToken cancellationToken);

    /// <summary>The item for display (not tracked), or null when it does not exist or belongs to another Provider.</summary>
    Task<CatalogItemDetails?> GetAsync(Guid catalogItemId, CancellationToken cancellationToken);

    /// <summary>Every item of the current Provider, by name and then by id; empty when there are none.</summary>
    Task<IReadOnlyList<CatalogItemDetails>> ListAsync(CancellationToken cancellationToken);

    /// <summary>
    /// Deletes the item at once, without checking its version (Design Note 2.4-T1a/T1b, decision B2).
    /// </summary>
    /// <returns>True when a row was deleted; false when it does not exist, was already deleted or belongs to another Provider.</returns>
    Task<bool> DeleteAsync(Guid catalogItemId, CancellationToken cancellationToken);

    /// <summary>
    /// Saves the added or loaded item, checking that a loaded item's <see cref="CatalogItem.Version"/> in the database is
    /// still the one that was loaded.
    /// </summary>
    /// <returns>True when saved; false when another save changed the item after it was loaded. Then nothing is saved.</returns>
    Task<bool> SaveChangesAsync(CancellationToken cancellationToken);
}