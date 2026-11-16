using ServiceProvider.Application.Auth;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Application.Customers;

/// <summary>
/// Checks a Customer card before anything is loaded and returns every field error at once (Design Note 2.1-T2). The
/// rules themselves are in <see cref="CustomerRules"/>, which the <see cref="Customer"/> guards use too. Values are
/// cleaned up first; an empty value counts as missing. Each field gets at most one error.
/// </summary>
public static class CustomerValidator
{
    public const string NameField = "name";
    public const string EmailField = "email";
    public const string PhonesField = "phones";
    public const string AddressesField = "addresses";
    public const string OnSiteContactNameField = "onSiteContactName";
    public const string OnSiteContactPhoneField = "onSiteContactPhone";
    public const string PrivateNotesField = "privateNotes";

    public static IReadOnlyList<CustomerError> Validate(CustomerCardInput card)
    {
        ArgumentNullException.ThrowIfNull(card);

        var errors = new List<CustomerError>();
        ValidateName(card.Name, NameField, required: true, errors);
        ValidateEmail(card.Email, errors);
        ValidatePhones(card.Phones ?? [], errors);
        ValidateAddresses(card.Addresses ?? [], errors);
        ValidateName(card.OnSiteContactName, OnSiteContactNameField, required: false, errors);
        ValidateOnSiteContactPhone(card.OnSiteContactPhone, errors);
        ValidateNotes(card.PrivateNotes, errors);

        return errors;
    }

    private static void ValidateName(string? value, string field, bool required, List<CustomerError> errors)
    {
        if (CustomerRules.CleanText(value) is not { } name)
        {
            if (required)
            {
                errors.Add(new CustomerError(CustomerErrorCodes.NameRequired, field));
            }

            return;
        }

        // Too long is told first: a text over the limit is not worth a character check, and one code per field is enough.
        if (name.Length > CustomerRules.NameMaxLength)
        {
            errors.Add(new CustomerError(CustomerErrorCodes.TooLong, field));
        }
        else if (!CustomerRules.IsValidNameText(name))
        {
            errors.Add(new CustomerError(CustomerErrorCodes.NameInvalid, field));
        }
    }

    private static void ValidateEmail(string? value, List<CustomerError> errors)
    {
        if (CompanyProfileRules.Clean(value) is not { } email)
        {
            errors.Add(new CustomerError(CustomerErrorCodes.EmailRequired, EmailField));
        }
        else if (email.Length > CustomerRules.EmailMaxLength)
        {
            errors.Add(new CustomerError(CustomerErrorCodes.TooLong, EmailField));
        }
        else if (!EmailAddressRules.IsValid(email))
        {
            errors.Add(new CustomerError(CustomerErrorCodes.EmailInvalid, EmailField));
        }
    }

    private static void ValidatePhones(IReadOnlyList<string?> phones, List<CustomerError> errors)
    {
        if (phones.Count > CustomerRules.MaxPhones)
        {
            errors.Add(new CustomerError(CustomerErrorCodes.TooManyPhones, PhonesField));

            // The entries are not checked: a list of thousands would give an error for each one.
            return;
        }

        for (var index = 0; index < phones.Count; index++)
        {
            // An empty entry in the list is not a phone number either; the form leaves empty rows out.
            if (!CustomerRules.TryNormalizePhone(phones[index], out _))
            {
                errors.Add(new CustomerError(CustomerErrorCodes.PhoneInvalid, $"{PhonesField}[{index}]"));
            }
        }
    }

    private static void ValidateAddresses(IReadOnlyList<CustomerAddressCardInput?> addresses, List<CustomerError> errors)
    {
        if (addresses.Count > CustomerRules.MaxAddresses)
        {
            errors.Add(new CustomerError(CustomerErrorCodes.TooManyAddresses, AddressesField));

            // The entries are not checked, as for the phones.
            return;
        }

        for (var index = 0; index < addresses.Count; index++)
        {
            var field = $"{AddressesField}[{index}]";
            var address = addresses[index];

            ValidateAddressText(address?.Text, $"{field}.text", CustomerRules.AddressMaxLength, CustomerErrorCodes.AddressRequired, errors);

            // An unknown number sent for the label counts as no label.
            if (address?.Label is not { } label || !Enum.IsDefined(label))
            {
                errors.Add(new CustomerError(CustomerErrorCodes.AddressLabelRequired, $"{field}.label"));
            }
            else if (label == CustomerAddressLabel.Other)
            {
                // The label text is checked only with Other; with any other label it is dropped, so never refused.
                ValidateAddressText(
                    address.OtherLabel, $"{field}.otherLabel", CustomerRules.OtherLabelMaxLength, CustomerErrorCodes.OtherLabelRequired, errors);
            }
        }
    }

    private static void ValidateAddressText(string? value, string field, int maxLength, string requiredCode, List<CustomerError> errors)
    {
        if (CustomerRules.CleanText(value) is not { } text)
        {
            errors.Add(new CustomerError(requiredCode, field));
        }
        else if (text.Length > maxLength)
        {
            errors.Add(new CustomerError(CustomerErrorCodes.TooLong, field));
        }
        else if (!CustomerRules.IsValidAddressText(text))
        {
            errors.Add(new CustomerError(CustomerErrorCodes.AddressInvalid, field));
        }
    }

    private static void ValidateOnSiteContactPhone(string? value, List<CustomerError> errors)
    {
        // Empty means no phone, which is never checked.
        if (CompanyProfileRules.Clean(value) is not null && !CustomerRules.TryNormalizePhone(value, out _))
        {
            errors.Add(new CustomerError(CustomerErrorCodes.PhoneInvalid, OnSiteContactPhoneField));
        }
    }

    private static void ValidateNotes(string? value, List<CustomerError> errors)
    {
        if (CustomerRules.CleanNotes(value) is { Length: > CustomerRules.NotesMaxLength })
        {
            errors.Add(new CustomerError(CustomerErrorCodes.NotesTooLong, PrivateNotesField));
        }
    }
}