using System.Text;

using ServiceProvider.Domain.Customers;

namespace ServiceProvider.Application.Customers;

/// <summary>
/// The whole Customer card as typed, shared by create and edit. Everything is nullable on purpose: a missing value is a
/// field error from <see cref="CustomerValidator"/>, not a generic binding error.
/// </summary>
/// <param name="Name">First and last name; required.</param>
/// <param name="Email">Required.</param>
/// <param name="Phones">0 to 3 phone numbers as typed, in the order to save; null means none.</param>
/// <param name="Addresses">0 to 3 Addresses, in the order to save; null means none.</param>
/// <param name="OnSiteContactName">Optional.</param>
/// <param name="OnSiteContactPhone">Optional.</param>
/// <param name="PrivateNotes">Optional; never logged.</param>
public sealed record CustomerCardInput(
    string? Name,
    string? Email,
    IReadOnlyList<string?>? Phones,
    IReadOnlyList<CustomerAddressCardInput?>? Addresses,
    string? OnSiteContactName,
    string? OnSiteContactPhone,
    string? PrivateNotes)
{
    /// <summary>The phones for <see cref="Customer.Create"/> or <see cref="Customer.Update"/>; only after <see cref="CustomerValidator"/> found no error.</summary>
    internal IReadOnlyList<string> PhonesToSave() => [.. (Phones ?? []).Select(phone => phone!)];

    /// <summary>
    /// The phones as the 10 digits that are saved (and compared by the duplicate check); only after
    /// <see cref="CustomerValidator"/> found no error.
    /// </summary>
    internal IReadOnlyList<string> PhoneNumbers() =>
        [.. PhonesToSave().Select(phone => CustomerRules.TryNormalizePhone(phone, out var number)
            ? number!
            : throw new InvalidOperationException("A phone number reached the duplicate check without being validated."))];

    /// <summary>The Addresses for <see cref="Customer.Create"/> or <see cref="Customer.Update"/>; only after <see cref="CustomerValidator"/> found no error.</summary>
    internal IReadOnlyList<CustomerAddressInput> AddressesToSave() =>
        [.. (Addresses ?? []).Select(address => new CustomerAddressInput(address!.Text, address.Label!.Value, address.OtherLabel))];

    // ToString() shows the list sizes only: every field is personal data, and an accidental log must not carry it.
    private bool PrintMembers(StringBuilder builder)
    {
        builder.Append("Phones = ").Append(Phones?.Count ?? 0).Append(", Addresses = ").Append(Addresses?.Count ?? 0);
        return true;
    }
}

/// <summary>One Address as typed.</summary>
/// <param name="Text">The Address as one line of text; required.</param>
/// <param name="Label">Home, Rental, Work or Other; required.</param>
/// <param name="OtherLabel">The label text; required with Other, ignored with any other label.</param>
public sealed record CustomerAddressCardInput(string? Text, CustomerAddressLabel? Label, string? OtherLabel)
{
    // ToString() shows the label only: the Address is personal data.
    private bool PrintMembers(StringBuilder builder)
    {
        builder.Append("Label = ").Append(Label);
        return true;
    }
}