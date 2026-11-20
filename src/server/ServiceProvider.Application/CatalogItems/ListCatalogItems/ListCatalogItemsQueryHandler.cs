namespace ServiceProvider.Application.CatalogItems.ListCatalogItems;

/// <summary>Lists the signed-in Provider's catalog items (Story 2.4); another Provider's items are never included.</summary>
public sealed class ListCatalogItemsQueryHandler(ICatalogItemRepository repository)
{
    /// <returns>Every item, by name and then by id; empty when there are none.</returns>
    public Task<IReadOnlyList<CatalogItemDetails>> HandleAsync(ListCatalogItemsQuery query, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(query);

        return repository.ListAsync(cancellationToken);
    }
}