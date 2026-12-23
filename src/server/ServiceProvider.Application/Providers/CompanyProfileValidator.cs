using ServiceProvider.Application.Auth;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Application.Providers;

/// <summary>
/// Checks Company profile input before anything is loaded and returns every field error at once
/// (Design Note 1.5-T1, decision C). The rules themselves are in <see cref="CompanyProfileRules"/>, which the
/// Domain guards use too. Values are trimmed first; an empty value counts as missing.
/// </summary>
public static class CompanyProfileValidator
{
    public const string BusinessNameField = "businessName";
    public const string PhoneField = "phone";
    public const string PhonesField = "phones";
    public const string AddressField = "address";
    public const string EmailField = "email";

    /// <summary>The onboarding input: a name up to the limit with only allowed characters and one valid phone, both required.</summary>
    public static IReadOnlyList<ProfileError> ValidateOnboarding(string? businessName, string? phone)
    {
        var errors = new List<ProfileError>();
        ValidateBusinessName(businessName, errors);

        var cleanPhone = CompanyProfileRules.Clean(phone);
        if (cleanPhone is null)
        {
            errors.Add(new ProfileError(ProfileErrorCodes.PhoneRequired, PhoneField));
        }
        else if (!CompanyProfileRules.TryNormalizePhone(cleanPhone, out _))
        {
            errors.Add(new ProfileError(ProfileErrorCodes.PhoneInvalid, PhoneField));
        }

        return errors;
    }

    /// <summary>
    /// The edit input: a required name up to the limit with only allowed characters, 1 to <see cref="CompanyProfileRules.MaxPhones"/> valid phones and
    /// an optional address that, once cleaned up (<see cref="CompanyProfileRules.CleanAddress"/>), is up to the limit and
    /// has only allowed characters, and an optional email that, once trimmed, is up to <see cref="CompanyProfileRules.EmailMaxLength"/>
    /// characters and a valid email address.
    /// </summary>
    public static IReadOnlyList<ProfileError> ValidateUpdate(
        string? businessName,
        IReadOnlyList<string?>? phones,
        string? address,
        string? email)
    {
        var errors = new List<ProfileError>();
        ValidateBusinessName(businessName, errors);
        ValidatePhones(phones ?? [], errors);
        ValidateAddress(address, errors);
        ValidateEmail(email, errors);

        return errors;
    }

    private static void ValidateBusinessName(string? businessName, List<ProfileError> errors)
    {
        if (CompanyProfileRules.CleanBusinessName(businessName) is not { } name)
        {
            errors.Add(new ProfileError(ProfileErrorCodes.BusinessNameRequired, BusinessNameField));
            return;
        }

        // Both rules are checked, so a name that breaks both gets both errors, as the address does.
        if (name.Length > CompanyProfileRules.BusinessNameMaxLength)
        {
            errors.Add(new ProfileError(ProfileErrorCodes.TooLong, BusinessNameField));
        }

        if (!CompanyProfileRules.IsValidBusinessNameText(name))
        {
            errors.Add(new ProfileError(ProfileErrorCodes.BusinessNameInvalid, BusinessNameField));
        }
    }

    private static void ValidatePhones(IReadOnlyList<string?> phones, List<ProfileError> errors)
    {
        if (phones.Count == 0)
        {
            errors.Add(new ProfileError(ProfileErrorCodes.PhonesRequired, PhonesField));
            return;
        }

        if (phones.Count > CompanyProfileRules.MaxPhones)
        {
            errors.Add(new ProfileError(ProfileErrorCodes.TooManyPhones, PhonesField));

            // The entries are not checked: a list of thousands would give an error for each one.
            return;
        }

        for (var index = 0; index < phones.Count; index++)
        {
            // An empty entry in the list is not a phone number either.
            if (!CompanyProfileRules.TryNormalizePhone(CompanyProfileRules.Clean(phones[index]), out _))
            {
                errors.Add(new ProfileError(ProfileErrorCodes.PhoneInvalid, $"{PhonesField}[{index}]"));
            }
        }
    }

    private static void ValidateEmail(string? email, List<ProfileError> errors)
    {
        // Empty after trimming means no email, which is never checked.
        if (CompanyProfileRules.Clean(email) is not { } cleaned)
        {
            return;
        }

        // Too long is told first: a text over the limit is not worth a format check, and one code per field is enough.
        if (cleaned.Length > CompanyProfileRules.EmailMaxLength)
        {
            errors.Add(new ProfileError(ProfileErrorCodes.TooLong, EmailField));
        }
        else if (!EmailAddressRules.IsValid(cleaned))
        {
            errors.Add(new ProfileError(ProfileErrorCodes.EmailInvalid, EmailField));
        }
    }

    private static void ValidateAddress(string? address, List<ProfileError> errors)
    {
        // Empty after cleanup means no address, which is never checked.
        if (CompanyProfileRules.CleanAddress(address) is not { } cleaned)
        {
            return;
        }

        // Both rules are checked, so an address that breaks both gets both errors.
        if (cleaned.Length > CompanyProfileRules.AddressMaxLength)
        {
            errors.Add(new ProfileError(ProfileErrorCodes.TooLong, AddressField));
        }

        if (!CompanyProfileRules.IsValidAddressText(cleaned))
        {
            errors.Add(new ProfileError(ProfileErrorCodes.AddressInvalid, AddressField));
        }
    }
}