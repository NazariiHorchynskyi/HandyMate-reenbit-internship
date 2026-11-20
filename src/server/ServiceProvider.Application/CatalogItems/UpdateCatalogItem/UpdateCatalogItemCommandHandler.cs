namespace ServiceProvider.Application.CatalogItems.UpdateCatalogItem;

/// <summary>
/// Replaces every field of a catalog item (Story 2.4). An edit made from an older version is refused, so a save on one
/// device never silently overwrites a save on another, as on Customer.
/// </summary>
public sealed class UpdateCatalogItemCommandHandler(ICatalogItemRepository repository)
{
    public async Task<CatalogItemChangeResult> HandleAsync(UpdateCatalogItemCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // Before loading: the answer to bad input does not depend on whether the id exists.
        var errors = CatalogItemValidator.Validate(command.Item);
        if (errors.Count > 0)
        {
            return CatalogItemChangeResult.Invalid(errors);
        }

        var item = await repository.FindAsync(command.CatalogItemId, cancellationToken);
        if (item is null)
        {
            return CatalogItemChangeResult.NotFound();
        }

        if (item.Version != command.Version)
        {
            return CatalogItemChangeResult.ChangedElsewhere();
        }

        var input = command.Item;
        item.Update(input.Name!, input.UnitPrice!.Value, input.Type!.Value, input.TaxStatus!.Value);

        // A save that got in between the version check above and this one is caught by the database.
        return await repository.SaveChangesAsync(cancellationToken)
            ? CatalogItemChangeResult.Saved(CatalogItemDetails.From(item))
            : CatalogItemChangeResult.ChangedElsewhere();
    }
}