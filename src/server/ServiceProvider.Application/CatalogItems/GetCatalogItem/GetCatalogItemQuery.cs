namespace ServiceProvider.Application.CatalogItems.GetCatalogItem;

/// <param name="CatalogItemId">The item to read; only the signed-in Provider's own items are found.</param>
public sealed record GetCatalogItemQuery(Guid CatalogItemId);