using System.Globalization;

using ServiceProvider.Domain.CatalogItems;

namespace ServiceProvider.Domain.Estimates;

/// <summary>
/// The Estimate rules (Story 4.1, Design Note 4.1-T1; limits from Design Note 4.2-T1). Name and Unit price keep the My Items
/// rules (<see cref="CatalogItems.CatalogItemRules"/>). With these limits the largest subtotal (20 × 999 × 999,999.99) and the
/// largest total (that subtotal plus 100% tax, about 40 billion) stay far inside the exact range of JavaScript numbers, and
/// inside the <c>decimal(13,2)</c> money columns.
/// </summary>
public static class EstimateRules
{
    /// <summary>The Estimate number prefix.</summary>
    public const string NumberPrefix = "E-";

    /// <summary>The most Line items an Estimate can have (Design Note 4.2-T1).</summary>
    public const int MaxItems = 20;

    /// <summary>The largest quantity of a Line item (Design Note 4.2-T1).</summary>
    public const int QuantityMax = 999;

    /// <summary>The number of the <paramref name="sequence"/>th Estimate of a Provider: <c>E-0001</c>; no upper limit (<c>E-10000</c> follows <c>E-9999</c>).</summary>
    public static string FormatNumber(int sequence)
    {
        ArgumentOutOfRangeException.ThrowIfLessThan(sequence, 1);

        return string.Create(CultureInfo.InvariantCulture, $"{NumberPrefix}{sequence:D4}");
    }

    /// <summary>The sum of quantity times unit price of the Line items, in <see cref="decimal"/>.</summary>
    public static decimal CalculateSubtotal(IEnumerable<EstimateLineItemInput> items)
    {
        ArgumentNullException.ThrowIfNull(items);

        return items.Sum(item => item.UnitPrice * item.Quantity);
    }

    /// <summary>The sum of quantity times unit price of the Taxable Line items only.</summary>
    public static decimal CalculateTaxableSum(IEnumerable<EstimateLineItemInput> items)
    {
        ArgumentNullException.ThrowIfNull(items);

        return items.Where(item => item.TaxStatus == TaxStatus.Taxable).Sum(item => item.UnitPrice * item.Quantity);
    }

    /// <summary>
    /// The tax on <paramref name="taxableSum"/> at <paramref name="ratePercent"/>: rate ÷ 100 × the sum, rounded once to the
    /// cent with <see cref="MidpointRounding.AwayFromZero"/> (half-up).
    /// </summary>
    public static decimal CalculateTax(decimal taxableSum, decimal ratePercent) =>
        Math.Round(ratePercent / 100m * taxableSum, 2, MidpointRounding.AwayFromZero);

    /// <summary>
    /// True when an Estimate cannot be made: it has a Taxable item and the Provider's tax rate is 0 (not set up, or 0%). The
    /// one rule behind both <see cref="Estimate.Create"/> and the Application check (<c>estimate.tax_rate_required</c>).
    /// </summary>
    public static bool IsTaxRateMissing(bool hasTaxableItem, decimal taxRate) => hasTaxableItem && taxRate == 0m;

    /// <summary>A quantity is a whole number from 1 to <see cref="QuantityMax"/>.</summary>
    public static bool IsValidQuantity(int quantity) => quantity is >= 1 and <= QuantityMax;

    /// <summary>How long a link works after Generate link: 7 × 24 hours (Story 4.6, Design Note 4.6-T1; the BA's decision, 4 Dec 2026).</summary>
    public static readonly TimeSpan LinkLifetime = TimeSpan.FromDays(7);

    /// <summary>True while a link generated to work until <paramref name="expiresAt"/> still works at <paramref name="utcNow"/>: <c>utcNow &lt; expiresAt</c>; false with no expiry.</summary>
    public static bool IsLinkWorking(DateTimeOffset? expiresAt, DateTimeOffset utcNow) =>
        expiresAt is not null && utcNow < expiresAt.Value;

    /// <summary>The most characters of the Customer's comment with a rejection, after trimming (Story 4.9, Design Note 4.8-T1).</summary>
    public const int CommentMaxLength = 1000;

    /// <summary>The comment trimmed at both ends (line breaks inside are kept), or null when nothing is left.</summary>
    public static string? CleanComment(string? comment)
    {
        var trimmed = comment?.Trim();
        return string.IsNullOrEmpty(trimmed) ? null : trimmed;
    }
}