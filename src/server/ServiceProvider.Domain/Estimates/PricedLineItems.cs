using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Domain.Estimates;

/// <summary>
/// The checked Line items of a new or changed priced document and its money (Story 5.2, Design Note 5.2-T1, decision A): the one
/// place for the Line item checks, the tax copy and the totals, shared by <see cref="Estimate.Create"/>, <see cref="Estimate.Update"/>,
/// <see cref="Estimate.Revise"/> and <see cref="Invoices.Invoice.Create"/>, so a tax or limit rule changes once. Nothing is changed here, so a
/// refusal leaves everything as it was.
/// </summary>
/// <param name="Items">The Line items with each name trimmed, in the order sent.</param>
/// <param name="TaxName">The Provider's tax name; null with no Taxable item or no name.</param>
/// <param name="TaxRate">The Provider's tax rate in percent; null with no Taxable item.</param>
/// <param name="Subtotal">The sum of quantity times unit price.</param>
/// <param name="Tax">The tax on the Taxable items, rounded half-up to the cent; null with no Taxable item.</param>
/// <param name="Total">The subtotal plus the tax.</param>
internal sealed record PricedLineItems(
    List<EstimateLineItemInput> Items,
    string? TaxName,
    decimal? TaxRate,
    decimal Subtotal,
    decimal? Tax,
    decimal Total)
{
    /// <summary>Checks <paramref name="items"/> and works out the tax copy and the money with the Provider's current Tax settings.</summary>
    /// <exception cref="ArgumentException">There is no item, there are more than <see cref="EstimateRules.MaxItems"/>, a value breaks a rule, or an item is Taxable and the Provider's tax rate is 0.</exception>
    internal static PricedLineItems Prepare(Provider provider, IReadOnlyList<EstimateLineItemInput> items)
    {
        if (items.Count == 0)
        {
            throw new ArgumentException("A document needs at least one Line item.", nameof(items));
        }

        if (items.Count > EstimateRules.MaxItems)
        {
            throw new ArgumentException($"A document can have at most {EstimateRules.MaxItems} Line items.", nameof(items));
        }

        var cleanItems = items.Select(GuardItem).ToList();

        // A Taxable item needs a tax rate (Design Note 4.3-T1).
        var taxRate = provider.TaxSettings.Rate;
        var taxableSum = EstimateRules.CalculateTaxableSum(cleanItems);
        var hasTaxableItem = cleanItems.Any(item => item.TaxStatus == TaxStatus.Taxable);
        if (EstimateRules.IsTaxRateMissing(hasTaxableItem, taxRate))
        {
            throw new ArgumentException("A Taxable Line item needs the Provider's tax rate to be above 0.", nameof(items));
        }

        var subtotal = EstimateRules.CalculateSubtotal(cleanItems);
        var tax = hasTaxableItem ? EstimateRules.CalculateTax(taxableSum, taxRate) : (decimal?)null;

        return new PricedLineItems(
            cleanItems,
            // With no Taxable item there is no tax, even when a rate is set.
            hasTaxableItem ? provider.TaxSettings.Name : null,
            hasTaxableItem ? taxRate : null,
            subtotal,
            tax,
            subtotal + (tax ?? 0m));
    }

    private static EstimateLineItemInput GuardItem(EstimateLineItemInput item)
    {
        ArgumentNullException.ThrowIfNull(item);

        var name = CatalogItemRules.CleanName(item.Name)
            ?? throw new ArgumentException("A Line item name is required.", nameof(item));

        if (name.Length > CatalogItemRules.NameMaxLength)
        {
            throw new ArgumentException($"A name must be at most {CatalogItemRules.NameMaxLength} characters.", nameof(item));
        }

        if (!CatalogItemRules.IsSingleLine(name))
        {
            throw new ArgumentException("A name must be on one line.", nameof(item));
        }

        if (!CatalogItemRules.IsValidUnitPrice(item.UnitPrice))
        {
            throw new ArgumentException(
                $"A Unit price must be from 0 to {CatalogItemRules.UnitPriceMax} with at most {CatalogItemRules.UnitPriceDecimals} decimal places.",
                nameof(item));
        }

        if (!Enum.IsDefined(item.Type) || !Enum.IsDefined(item.TaxStatus))
        {
            throw new ArgumentException("A type must be Service or Material and a tax status Taxable or NotTaxable.", nameof(item));
        }

        if (!EstimateRules.IsValidQuantity(item.Quantity))
        {
            throw new ArgumentException(
                $"A quantity must be from 1 to {EstimateRules.QuantityMax}.", nameof(item));
        }

        return item with { Name = name };
    }
}