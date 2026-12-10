using ServiceProvider.Domain.CatalogItems;

namespace ServiceProvider.Application.Estimates;

/// <summary>A Line item as the client sent it; every field is nullable so a missing one is a field error, not a failed request.</summary>
public sealed record EstimateItemInput(string? Name, decimal? UnitPrice, CatalogItemType? Type, bool? Taxable, int? Quantity);