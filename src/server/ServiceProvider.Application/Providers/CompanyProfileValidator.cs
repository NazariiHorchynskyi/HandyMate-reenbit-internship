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
    public const string StateField = "address.state";
    public const string ZipField = "address.zip";

    /// <summary>The onboarding input: a name up to the limit (optional) and one valid phone (required).</summary>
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

    /// <summary>The edit input: a name up to the limit, 1 to the maximum valid phones and an address whose filled parts are valid.</summary>
    public static IReadOnlyList<ProfileError> ValidateUpdate(
        string? businessName,
        IReadOnlyList<string?>? phones,
        ProfileAddressInput? address)
    {
        var errors = new List<ProfileError>();
        ValidateBusinessName(businessName, errors);
        ValidatePhones(phones ?? [], errors);
        if (address is not null)
        {
            ValidateAddress(address, errors);
        }

        return errors;
    }

    private static void ValidateBusinessName(string? businessName, List<ProfileError> errors)
    {
        if (CompanyProfileRules.Clean(businessName)?.Length > CompanyProfileRules.BusinessNameMaxLength)
        {
            errors.Add(new ProfileError(ProfileErrorCodes.TooLong, BusinessNameField));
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

    private static void ValidateAddress(ProfileAddressInput address, List<ProfileError> errors)
    {
        var street = CompanyProfileRules.Clean(address.Street);
        var apartment = CompanyProfileRules.Clean(address.Apartment);
        var city = CompanyProfileRules.Clean(address.City);
        var state = CompanyProfileRules.Clean(address.State);
        var zip = CompanyProfileRules.Clean(address.Zip);

        if (CompanyProfileRules.AddressLength(street, apartment, city, state, zip) > CompanyProfileRules.AddressMaxLength)
        {
            errors.Add(new ProfileError(ProfileErrorCodes.TooLong, AddressField));
        }

        if (state is not null && !CompanyProfileRules.IsValidState(state))
        {
            errors.Add(new ProfileError(ProfileErrorCodes.StateInvalid, StateField));
        }

        if (zip is not null && !CompanyProfileRules.IsValidZip(zip))
        {
            errors.Add(new ProfileError(ProfileErrorCodes.ZipInvalid, ZipField));
        }
    }
}