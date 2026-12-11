using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Domain.Invoices;

/// <summary>
/// One Line item of an <see cref="Invoice"/> (Story 5.1, Design Note 5.1-T1): a copy of an Estimate's Line item, so editing My
/// Items or the Estimate later does not change it. It has its own id and no Provider of its own: it is reached and isolated only
/// through its Invoice. Only <see cref="Invoice.CreateFromEstimate"/>, <see cref="Invoice.Create"/> and <see cref="Invoice.Update"/> make one.
/// </summary>
public sealed class InvoiceLineItem
{
    // Used by EF Core to materialize rows; application code uses Invoice.CreateFromEstimate.
    private InvoiceLineItem()
    {
        Name = string.Empty;
    }

    public Guid Id { get; private set; }

    /// <summary>The Invoice the item belongs to; never changes.</summary>
    public Guid InvoiceId { get; private set; }

    /// <summary>The order the item was entered in, 0 for the first (the Estimate's order).</summary>
    public int Position { get; private set; }

    /// <summary>The item name, as on the Estimate.</summary>
    public string Name { get; private set; }

    /// <summary>The Unit price in USD with 2 decimal places, as on the Estimate.</summary>
    public decimal UnitPrice { get; private set; }

    public CatalogItemType Type { get; private set; }

    public TaxStatus TaxStatus { get; private set; }

    /// <summary>From 1 to <see cref="EstimateRules.QuantityMax"/>.</summary>
    public int Quantity { get; private set; }

    internal static InvoiceLineItem Create(Guid id, Guid invoiceId, int position, EstimateLineItemInput input) =>
        new()
        {
            Id = id,
            InvoiceId = invoiceId,
            Position = position,
            Name = input.Name,
            // Always 2 decimal places (150.5 becomes 150.50), as the decimal(18,2) column returns it.
            UnitPrice = decimal.Round(input.UnitPrice, CatalogItemRules.UnitPriceDecimals) + 0.00m,
            Type = input.Type,
            TaxStatus = input.TaxStatus,
            Quantity = input.Quantity,
        };

    internal static InvoiceLineItem CopyOf(Guid id, Guid invoiceId, EstimateLineItem item) =>
        new()
        {
            Id = id,
            InvoiceId = invoiceId,
            Position = item.Position,
            Name = item.Name,
            UnitPrice = item.UnitPrice,
            Type = item.Type,
            TaxStatus = item.TaxStatus,
            Quantity = item.Quantity,
        };
}