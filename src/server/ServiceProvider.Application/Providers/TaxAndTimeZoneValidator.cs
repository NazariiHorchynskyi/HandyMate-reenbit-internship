using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Application.Providers;

/// <summary>
/// Checks Tax settings and time zone input before anything is loaded and returns every field error at once
/// (Story 1.8, Design Note 1.8-T1). The rules themselves are in <see cref="TaxRules"/> and <see cref="TimeZoneRules"/>,
/// which the Domain guards use too.
/// </summary>
public static class TaxAndTimeZoneValidator
{
    public const string TaxNameField = "taxName";
    public const string TaxRateField = "taxRate";
    public const string TimeZoneIdField = "timeZoneId";

    /// <summary>
    /// A required rate from 0 to 100 with up to 3 decimal places; with a rate above 0, a required tax name that, once
    /// cleaned up (<see cref="TaxRules.CleanName"/>), is up to the limit and has only allowed characters (at 0 the name is
    /// ignored); and a time zone that <see cref="TimeZoneRules.Find"/> matches to a US one, as at sign-up.
    /// </summary>
    public static IReadOnlyList<ProfileError> Validate(string? taxName, decimal? taxRate, string? timeZoneId)
    {
        var errors = new List<ProfileError>();

        // Only a rate above 0 needs a name; at 0 (tax-exempt) the name is cleared, whatever was sent.
        if (taxRate > 0m)
        {
            ValidateTaxName(taxName, errors);
        }

        if (taxRate is null)
        {
            errors.Add(new ProfileError(ProfileErrorCodes.TaxRateRequired, TaxRateField));
        }
        else if (!TaxRules.IsValidRate(taxRate.Value))
        {
            errors.Add(new ProfileError(ProfileErrorCodes.TaxRateInvalid, TaxRateField));
        }

        if (TimeZoneRules.Find(timeZoneId) is null)
        {
            errors.Add(new ProfileError(ProfileErrorCodes.TimeZoneInvalid, TimeZoneIdField));
        }

        return errors;
    }

    private static void ValidateTaxName(string? taxName, List<ProfileError> errors)
    {
        if (TaxRules.CleanName(taxName) is not { } cleaned)
        {
            errors.Add(new ProfileError(ProfileErrorCodes.TaxNameRequired, TaxNameField));
            return;
        }

        // Both rules are checked, so a name that breaks both gets both errors, as the address does.
        if (cleaned.Length > TaxRules.NameMaxLength)
        {
            errors.Add(new ProfileError(ProfileErrorCodes.TooLong, TaxNameField));
        }

        if (!TaxRules.IsValidNameText(cleaned))
        {
            errors.Add(new ProfileError(ProfileErrorCodes.TaxNameInvalid, TaxNameField));
        }
    }
}