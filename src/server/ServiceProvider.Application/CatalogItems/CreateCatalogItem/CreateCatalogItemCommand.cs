namespace ServiceProvider.Application.CatalogItems.CreateCatalogItem;

/// <param name="Item">The new item as typed. The owner is the signed-in Provider, never a value from the request.</param>
public sealed record CreateCatalogItemCommand(CatalogItemInput Item);