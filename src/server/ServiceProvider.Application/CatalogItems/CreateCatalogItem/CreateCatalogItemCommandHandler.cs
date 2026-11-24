using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.CatalogItems;

namespace ServiceProvider.Application.CatalogItems.CreateCatalogItem;

/// <summary>
/// Adds an item to the signed-in Provider's catalog (Story 2.4). The Provider comes from the access token
/// (<see cref="ICurrentProvider"/>), so an item can only ever be created for oneself.
/// </summary>
public sealed class CreateCatalogItemCommandHandler(
    ICatalogItemRepository repository,
    ICurrentProvider currentProvider,
    TimeProvider timeProvider)
{
    public async Task<CatalogItemChangeResult> HandleAsync(CreateCatalogItemCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        var errors = CatalogItemValidator.Validate(command.Item);
        if (errors.Count > 0)
        {
            return CatalogItemChangeResult.Invalid(errors);
        }

        // Every endpoint requires a token with a valid provider_id, so a missing one is a bug, not an expected outcome.
        var providerId = currentProvider.ProviderId
            ?? throw new InvalidOperationException("A catalog item can be created only by a signed-in Provider.");

        var input = command.Item;
        var item = CatalogItem.Create(
            providerId,
            timeProvider.GetUtcNow(),
            input.Name!,
            input.UnitPrice!.Value,
            input.Type!.Value,
            input.TaxStatus!.Value);
        repository.Add(item);

        // A new row cannot collide with another save's version; anything else is a database error and is thrown.
        if (!await repository.SaveChangesAsync(cancellationToken))
        {
            throw new InvalidOperationException("A new catalog item was reported as changed elsewhere.");
        }

        return CatalogItemChangeResult.Saved(CatalogItemDetails.From(item));
    }
}