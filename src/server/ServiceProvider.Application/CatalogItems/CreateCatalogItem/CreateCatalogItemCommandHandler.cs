using ServiceProvider.Application.Providers;

namespace ServiceProvider.Application.CatalogItems.CreateCatalogItem;

/// <summary>
/// Adds an item to the signed-in Provider's catalog (Story 2.4). The Provider comes from the access token
/// (<see cref="ICurrentProvider"/>), so an item can only ever be created for oneself.
/// </summary>
/// <remarks>Stub (2.4-T1a): implemented in 2.4-T1b.</remarks>
public sealed class CreateCatalogItemCommandHandler(
    ICatalogItemRepository repository,
    ICurrentProvider currentProvider,
    TimeProvider timeProvider)
{
    public Task<CatalogItemChangeResult> HandleAsync(CreateCatalogItemCommand command, CancellationToken cancellationToken)
    {
        // Keeps the constructor contract without a "parameter is unread" warning until 2.4-T1b uses them.
        _ = (repository, currentProvider, timeProvider);
        throw new NotImplementedException();
    }
}