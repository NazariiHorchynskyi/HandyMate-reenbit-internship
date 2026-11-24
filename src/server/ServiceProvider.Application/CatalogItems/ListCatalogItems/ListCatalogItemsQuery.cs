namespace ServiceProvider.Application.CatalogItems.ListCatalogItems;

/// <summary>
/// Lists every item of the signed-in Provider's catalog for My Items and the Item picker (Stories 2.4 and 2.5). No search
/// or paging parameters: search and sorting run in the browser.
/// </summary>
public sealed record ListCatalogItemsQuery;