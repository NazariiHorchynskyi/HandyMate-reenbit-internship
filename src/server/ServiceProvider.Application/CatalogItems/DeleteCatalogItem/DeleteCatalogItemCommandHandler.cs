namespace ServiceProvider.Application.CatalogItems.DeleteCatalogItem;

/// <summary>
/// Deletes a catalog item for good (Story 2.4), without checking its version. Documents already created keep their own
/// copies of the line, so nothing else changes.
/// </summary>
/// <remarks>Stub (2.4-T1a): implemented in 2.4-T1b.</remarks>
public sealed class DeleteCatalogItemCommandHandler(ICatalogItemRepository repository)
{
    /// <returns>True when the item was deleted; false when it does not exist, was already deleted or is another Provider's.</returns>
    public Task<bool> HandleAsync(DeleteCatalogItemCommand command, CancellationToken cancellationToken)
    {
        // Keeps the constructor contract without a "parameter is unread" warning until 2.4-T1b uses it.
        _ = repository;
        throw new NotImplementedException();
    }
}