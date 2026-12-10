using ServiceProvider.Domain.CatalogItems;

namespace ServiceProvider.Domain.Estimates;

/// <summary>
/// One Line item of an <see cref="Estimate"/> (Story 4.1, Design Note 4.1-T1): a copy of what was typed or picked, so
/// editing My Items later does not change it. It has its own id and no Provider of its own: it is reached and isolated
/// only through its Estimate. Only <see cref="Estimate.Create"/> and <see cref="Estimate.Update"/> make one.
/// </summary>
public sealed class EstimateLineItem
{
    // Used by EF Core to materialize rows; application code uses Estimate.Create and Update.
    private EstimateLineItem()
    {
        Name = string.Empty;
    }

    public Guid Id { get; private set; }

    /// <summary>The Estimate the item belongs to; never changes.</summary>
    public Guid EstimateId { get; private set; }

    /// <summary>The order the item was entered in, 0 for the first.</summary>
    public int Position { get; private set; }

    /// <summary>The item name, trimmed, one line, up to 100 characters.</summary>
    public string Name { get; private set; }

    /// <summary>The Unit price in USD with 2 decimal places, 0 to 999,999.99.</summary>
    public decimal UnitPrice { get; private set; }

    public CatalogItemType Type { get; private set; }

    public TaxStatus TaxStatus { get; private set; }

    /// <summary>A whole number above 0.</summary>
    public int Quantity { get; private set; }

    internal static EstimateLineItem Create(Guid id, Guid estimateId, int position, EstimateLineItemInput input) =>
        new()
        {
            Id = id,
            EstimateId = estimateId,
            Position = position,
            Name = input.Name,
            // Always 2 decimal places (150.5 becomes 150.50), as the decimal(18,2) column returns it.
            UnitPrice = decimal.Round(input.UnitPrice, CatalogItemRules.UnitPriceDecimals) + 0.00m,
            Type = input.Type,
            TaxStatus = input.TaxStatus,
            Quantity = input.Quantity,
        };
}