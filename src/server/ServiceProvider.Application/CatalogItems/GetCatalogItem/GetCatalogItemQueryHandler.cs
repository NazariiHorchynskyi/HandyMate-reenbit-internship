namespace ServiceProvider.Application.CatalogItems.GetCatalogItem;

/// <summary>
/// Reads one catalog item (Story 2.4). Another Provider's id finds nothing, exactly like an id that does not exist.
/// </summary>
/// <remarks>Stub (2.4-T1a): implemented in 2.4-T1b.</remarks>
public sealed class GetCatalogItemQueryHandler(ICatalogItemRepository repository)
{
    /// <returns>The item, or null for a missing or another Provider's id.</returns>
    public Task<CatalogItemDetails?> HandleAsync(GetCatalogItemQuery query, CancellationToken cancellationToken)
    {
        // Keeps the constructor contract without a "parameter is unread" warning until 2.4-T1b uses it.
        _ = repository;
        throw new NotImplementedException();
    }
}