using System.Globalization;

namespace ServiceProvider.Domain.Estimates;

/// <summary>
/// The Estimate rules (Story 4.1, Design Note 4.1-T1; limits from Design Note 4.2-T1). Name and Unit price keep the My Items
/// rules (<see cref="CatalogItems.CatalogItemRules"/>). With these limits the largest subtotal (20 × 999 × 999,999.99) stays
/// far inside the exact range of JavaScript numbers.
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

    /// <summary>A quantity is a whole number from 1 to <see cref="QuantityMax"/>.</summary>
    public static bool IsValidQuantity(int quantity) => quantity is >= 1 and <= QuantityMax;
}