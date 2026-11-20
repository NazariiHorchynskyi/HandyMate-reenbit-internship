namespace ServiceProvider.Application.CatalogItems;

/// <summary>A catalog item field error.</summary>
/// <param name="Code">A code from <see cref="CatalogItemErrorCodes"/>.</param>
/// <param name="Field">The request field as the client sends it: <c>name</c>, <c>unitPrice</c>, <c>type</c> or <c>taxStatus</c>.</param>
public sealed record CatalogItemError(string Code, string Field);