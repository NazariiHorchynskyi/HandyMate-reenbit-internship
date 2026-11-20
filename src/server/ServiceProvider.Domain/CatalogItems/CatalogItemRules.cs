using System.Text;

namespace ServiceProvider.Domain.CatalogItems;

/// <summary>
/// The limits of a catalog item (Story 2.4, Design Note 2.4-T1a/T1b). The Application validator turns a broken rule into
/// a field error code; the <see cref="CatalogItem"/> methods guard the same rules by throwing.
/// </summary>
public static class CatalogItemRules
{
    /// <summary>The longest Item name, counted after <see cref="CleanName"/>.</summary>
    public const int NameMaxLength = 100;

    /// <summary>The highest Unit price in USD.</summary>
    public const decimal UnitPriceMax = 999_999.99m;

    /// <summary>The most decimal places a Unit price may have.</summary>
    public const int UnitPriceDecimals = 2;

    // CR, LF, next line (U+0085), line separator (U+2028) and paragraph separator (U+2029).
    private static readonly char[] LineBreaks = ['\r', '\n', '\x0085', '\x2028', '\x2029'];

    /// <summary>Trims the Item name and puts it in Unicode form C; spaces inside are kept.</summary>
    /// <returns>The cleaned name; null when nothing is left.</returns>
    public static string? CleanName(string? value)
    {
        var trimmed = value?.Trim();
        return string.IsNullOrEmpty(trimmed) ? null : trimmed.Normalize(NormalizationForm.FormC);
    }

    /// <summary>Whether the name has no line break (<c>\r</c>, <c>\n</c>, U+0085, U+2028, U+2029).</summary>
    public static bool IsSingleLine(string name)
    {
        ArgumentNullException.ThrowIfNull(name);

        return name.AsSpan().IndexOfAny(LineBreaks) < 0;
    }

    /// <summary>
    /// Whether a Unit price is from 0 to <see cref="UnitPriceMax"/> with at most <see cref="UnitPriceDecimals"/> decimal
    /// places by value (<c>80.250</c> is fine, <c>80.255</c> is not).
    /// </summary>
    public static bool IsValidUnitPrice(decimal unitPrice) =>
        unitPrice is >= 0m and <= UnitPriceMax && decimal.Round(unitPrice, UnitPriceDecimals) == unitPrice;
}