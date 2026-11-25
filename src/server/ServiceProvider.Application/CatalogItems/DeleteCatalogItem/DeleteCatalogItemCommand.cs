namespace ServiceProvider.Application.CatalogItems.DeleteCatalogItem;

/// <param name="CatalogItemId">The item to delete; only the signed-in Provider's own items are found.</param>
public sealed record DeleteCatalogItemCommand(Guid CatalogItemId);