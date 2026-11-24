namespace ServiceProvider.Application.CatalogItems.DeleteCatalogItem;

/// <summary>
/// Deletes a catalog item for good (Story 2.4), without checking its version. Documents already created keep their own
/// copies of the line, so nothing else changes.
/// </summary>
public sealed class DeleteCatalogItemCommandHandler(ICatalogItemRepository repository)
{
    /// <returns>True when the item was deleted; false when it does not exist, was already deleted or is another Provider's.</returns>
    public Task<bool> HandleAsync(DeleteCatalogItemCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        return repository.DeleteAsync(command.CatalogItemId, cancellationToken);
    }
}