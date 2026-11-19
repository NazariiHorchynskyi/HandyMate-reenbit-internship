namespace ServiceProvider.Application.CatalogItems.UpdateCatalogItem;

/// <summary>
/// Replaces every field of a catalog item (Story 2.4). An edit made from an older version is refused, so a save on one
/// device never silently overwrites a save on another, as on Customer.
/// </summary>
/// <remarks>Stub (2.4-T1a): implemented in 2.4-T1b.</remarks>
public sealed class UpdateCatalogItemCommandHandler(ICatalogItemRepository repository)
{
    public Task<CatalogItemChangeResult> HandleAsync(UpdateCatalogItemCommand command, CancellationToken cancellationToken)
    {
        // Keeps the constructor contract without a "parameter is unread" warning until 2.4-T1b uses it.
        _ = repository;
        throw new NotImplementedException();
    }
}