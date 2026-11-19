namespace ServiceProvider.Application.CatalogItems.UpdateCatalogItem;

/// <param name="CatalogItemId">The item to change; only the signed-in Provider's own items are found.</param>
/// <param name="Item">The whole item as typed.</param>
/// <param name="Version">The <see cref="Domain.CatalogItems.CatalogItem.Version"/> the client read.</param>
public sealed record UpdateCatalogItemCommand(Guid CatalogItemId, CatalogItemInput Item, int Version);