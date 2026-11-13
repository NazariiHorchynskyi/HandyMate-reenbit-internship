namespace ServiceProvider.Domain.Providers;

/// <summary>
/// The limits and formats of the Tax settings (Story 1.8, Design Note 1.8-T1). The Application validator turns a broken
/// rule into a field error code; <see cref="TaxSettings.Create"/> guards the same rules by throwing, so the two never
/// drift apart.
/// </summary>
public static class TaxRules
{
    /// <summary>The longest tax name, counted after <see cref="CleanName"/>.</summary>
    public const int NameMaxLength = 30;

    /// <summary>The lowest rate in percent: 0 means no tax (tax-exempt).</summary>
    public const decimal MinRate = 0m;

    /// <summary>The highest rate in percent, allowed itself.</summary>
    public const decimal MaxRate = 100m;

    /// <summary>The most decimal places a rate may have (the column is <c>decimal(6,3)</c>).</summary>
    public const int RateMaxDecimalPlaces = 3;

    /// <summary>The characters a tax name may have besides Latin letters.</summary>
    public const string NamePunctuation = " -.,'&/()";

    /// <summary>
    /// Cleans a tax name as typed, like the address (<see cref="CompanyProfileRules.CleanAddress"/>): curly quotes become
    /// straight ones, the ends are trimmed and every run of whitespace becomes one space.
    /// </summary>
    /// <returns>The cleaned name, e.g. <c>"Sales tax"</c>; null when nothing is left.</returns>
    public static string? CleanName(string? value) => CompanyProfileRules.CleanAddress(value);

    /// <summary>
    /// Whether a cleaned tax name has only allowed characters: Latin letters (A–Z, a–z), the space and
    /// <c>- . , ' &amp; / ( )</c>. Digits, letters such as <c>é</c> and other signs are not allowed.
    /// </summary>
    public static bool IsValidNameText(string name)
    {
        ArgumentNullException.ThrowIfNull(name);

        return name.All(character => char.IsAsciiLetter(character) || NamePunctuation.Contains(character));
    }

    /// <summary>
    /// Whether a rate is from <see cref="MinRate"/> to <see cref="MaxRate"/>, both included, with at most
    /// <see cref="RateMaxDecimalPlaces"/> decimal places in value: <c>8.8750</c> is fine, <c>8.8751</c> is not.
    /// </summary>
    public static bool IsValidRate(decimal rate) =>
        rate is >= MinRate and <= MaxRate && decimal.Round(rate, RateMaxDecimalPlaces) == rate;

    /// <summary>The same rate without trailing zeros, e.g. <c>8.500</c> becomes <c>8.5</c> and <c>0.000</c> becomes <c>0</c>.</summary>
    public static decimal Normalize(decimal rate) => rate / 1.0000000000000000000000000000m;
}