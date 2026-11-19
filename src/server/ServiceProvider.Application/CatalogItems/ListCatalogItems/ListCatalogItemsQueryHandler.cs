namespace ServiceProvider.Application.CatalogItems.ListCatalogItems;

/// <summary>Lists the signed-in Provider's catalog items (Story 2.4); another Provider's items are never included.</summary>
/// <remarks>Stub (2.4-T1a): implemented in 2.4-T1b.</remarks>
public sealed class ListCatalogItemsQueryHandler(ICatalogItemRepository repository)
{
    /// <returns>Every item, by name and then by id; empty when there are none.</returns>
    public Task<IReadOnlyList<CatalogItemDetails>> HandleAsync(ListCatalogItemsQuery query, CancellationToken cancellationToken)
    {
        // Keeps the constructor contract without a "parameter is unread" warning until 2.4-T1b uses it.
        _ = repository;
        throw new NotImplementedException();
    }
}