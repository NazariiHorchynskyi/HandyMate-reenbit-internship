namespace ServiceProvider.Domain.Providers;

/// <summary>
/// The Provider's tax: a name and a rate in percent that always change together (Story 1.8, Design Note 1.8-T1,
/// decision B). A rate of 0 means no tax (tax-exempt), and then there is no name. Immutable: a change replaces the whole
/// value. Stored as an EF Core complex type in the <c>Providers</c> table.
/// </summary>
public sealed record TaxSettings
{
    // Used by EF Core to materialize rows; application code uses Create or None.
    private TaxSettings()
    {
    }

    private TaxSettings(string? name, decimal rate)
    {
        Name = name;
        Rate = rate;
    }

    /// <summary>
    /// No tax: rate 0 and no name. Every new Provider starts with it. A new instance on each access, so no two Providers
    /// share one that EF Core could write to.
    /// </summary>
    public static TaxSettings None => new(null, 0m);

    /// <summary>The tax name shown on Documents, e.g. <c>Sales tax</c>, in its cleaned-up form; null when the rate is 0.</summary>
    public string? Name { get; private set; }

    /// <summary>The rate in percent, e.g. <c>8.875</c>; from 0 to 100 with up to 3 decimal places. 0 means no tax.</summary>
    public decimal Rate { get; private set; }

    /// <summary>
    /// The tax settings for a name and a rate as typed. A rate of 0 gives <see cref="None"/> and the name is ignored;
    /// above 0 the name is cleaned up (<see cref="TaxRules.CleanName"/>) and required.
    /// </summary>
    /// <param name="name">The tax name as typed; required when <paramref name="rate"/> is above 0.</param>
    /// <param name="rate">The rate in percent (<see cref="TaxRules.IsValidRate"/>), saved without trailing zeros.</param>
    /// <exception cref="ArgumentException">
    /// The rate is out of range or has too many decimal places; or, with a rate above 0, the name is missing, too long or
    /// has a character that is not allowed.
    /// </exception>
    public static TaxSettings Create(string? name, decimal rate)
    {
        if (!TaxRules.IsValidRate(rate))
        {
            throw new ArgumentException(
                $"Tax rate must be from {TaxRules.MinRate} to {TaxRules.MaxRate} with at most {TaxRules.RateMaxDecimalPlaces} decimal places.",
                nameof(rate));
        }

        if (rate == 0m)
        {
            return None;
        }

        var cleaned = TaxRules.CleanName(name)
            ?? throw new ArgumentException("Tax name is required when the rate is above 0.", nameof(name));
        if (cleaned.Length > TaxRules.NameMaxLength)
        {
            throw new ArgumentException($"Tax name must be at most {TaxRules.NameMaxLength} characters.", nameof(name));
        }

        if (!TaxRules.IsValidNameText(cleaned))
        {
            throw new ArgumentException("Tax name has a character that is not allowed.", nameof(name));
        }

        return new TaxSettings(cleaned, TaxRules.Normalize(rate));
    }
}