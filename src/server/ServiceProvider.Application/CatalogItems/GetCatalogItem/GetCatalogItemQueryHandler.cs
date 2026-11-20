namespace ServiceProvider.Application.CatalogItems.GetCatalogItem;

/// <summary>
/// Reads one catalog item (Story 2.4). Another Provider's id finds nothing, exactly like an id that does not exist.
/// </summary>
public sealed class GetCatalogItemQueryHandler(ICatalogItemRepository repository)
{
    /// <returns>The item, or null for a missing or another Provider's id.</returns>
    public Task<CatalogItemDetails?> HandleAsync(GetCatalogItemQuery query, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(query);

        return repository.GetAsync(query.CatalogItemId, cancellationToken);
    }
}