using ServiceProvider.Domain.CatalogItems;

namespace ServiceProvider.Application.CatalogItems;

/// <summary>
/// A catalog item as typed, shared by create and edit (Story 2.4). Everything is nullable on purpose: a missing value is
/// a field error from <see cref="CatalogItemValidator"/>, not a generic binding error.
/// </summary>
/// <param name="Name">The Item name; required.</param>
/// <param name="UnitPrice">The Unit price in USD; required.</param>
/// <param name="Type">Service or Material; required, no default.</param>
/// <param name="TaxStatus">Taxable or Not taxable; required, no default.</param>
public sealed record CatalogItemInput(string? Name, decimal? UnitPrice, CatalogItemType? Type, TaxStatus? TaxStatus);