using ServiceProvider.Domain.CatalogItems;

namespace ServiceProvider.Domain.Estimates;

/// <summary>A Line item as typed, before <see cref="Estimate.Create"/> checks it.</summary>
/// <param name="Name">Required; trimmed, one line, up to 100 characters (the My Items rule).</param>
/// <param name="UnitPrice">0 to 999,999.99 with at most 2 decimals (the My Items rule).</param>
/// <param name="Type">Service or Material.</param>
/// <param name="TaxStatus">Taxable or NotTaxable.</param>
/// <param name="Quantity">A whole number above 0.</param>
public sealed record EstimateLineItemInput(string Name, decimal UnitPrice, CatalogItemType Type, TaxStatus TaxStatus, int Quantity);