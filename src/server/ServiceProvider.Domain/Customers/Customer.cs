using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Domain.Customers;

/// <summary>
/// A customer of one Provider (Story 2.1, Design Note 2.1-T2): the Customer card with its name, email, phones,
/// Addresses, On-site contact, private notes and the edit-conflict version. It belongs to exactly one Provider for its
/// whole life: <see cref="ProviderId"/> is set once, by <see cref="Create"/>, and no method changes it. A Customer
/// is archived and restored (<see cref="Archive"/>, <see cref="Restore"/>); only one with no Jobs can be deleted (Story 2.3).
/// </summary>
public sealed class Customer : IProviderOwned
{
    // Kept in Position order by the methods below; rows read from the database may come in any order.
    private readonly List<CustomerPhone> _phones = [];
    private readonly List<CustomerAddress> _addresses = [];

    // Used by EF Core to materialize rows; application code uses Create.
    private Customer()
    {
        Name = string.Empty;
        Email = string.Empty;
    }

    public Guid Id { get; private set; }

    /// <summary>The Provider the Customer belongs to; never changes.</summary>
    public Guid ProviderId { get; private set; }

    /// <summary>First and last name in one field, in its cleaned-up form (<see cref="CustomerRules.CleanText"/>).</summary>
    public string Name { get; private set; }

    /// <summary>The email, saved trimmed and as typed. Its format is checked by the Application validator.</summary>
    public string Email { get; private set; }

    /// <summary>The phone numbers in their saved order (<see cref="CustomerPhone.Position"/>).</summary>
    public IReadOnlyList<CustomerPhone> Phones => [.. _phones.OrderBy(phone => phone.Position)];

    /// <summary>The Addresses in their saved order (<see cref="CustomerAddress.Position"/>).</summary>
    public IReadOnlyList<CustomerAddress> Addresses => [.. _addresses.OrderBy(address => address.Position)];

    /// <summary>The name of whoever meets the Provider on site; null when none. Follows the Name rules.</summary>
    public string? OnSiteContactName { get; private set; }

    /// <summary>The On-site contact's phone as 10 digits; null when none. Follows the Phone rules.</summary>
    public string? OnSiteContactPhone { get; private set; }

    /// <summary>
    /// The Provider's private notes ("Notes (only you see these)", FR13); null when none. Only the full Customer card
    /// reads them: no Document, Version, email, Customer link, list row or log may carry them.
    /// </summary>
    public string? PrivateNotes { get; private set; }

    /// <summary>
    /// The edit-conflict version: 0 for a new Customer, raised by 1 on every edit, archive and restore. An edit made
    /// from an older version is refused, so a save on one device never silently overwrites a save on another.
    /// </summary>
    public int Version { get; private set; }

    /// <summary>When the card was created (UTC).</summary>
    public DateTimeOffset CreatedAt { get; private set; }

    /// <summary>When the Customer was archived (UTC); null while it is active.</summary>
    public DateTimeOffset? ArchivedAt { get; private set; }

    /// <summary>True while the Customer is archived. It can still be read by id; the client does not offer Edit for it.</summary>
    public bool IsArchived => ArchivedAt is not null;

    /// <summary>Creates a Customer of <paramref name="providerId"/> with <see cref="Version"/> 0.</summary>
    /// <param name="providerId">The signed-in Provider; required.</param>
    /// <param name="utcNow">The creation time, with a zero offset.</param>
    /// <param name="name">Required; see <see cref="Update"/> for this and the other fields.</param>
    /// <param name="email">Required.</param>
    /// <param name="phones">0 to <see cref="CustomerRules.MaxPhones"/>.</param>
    /// <param name="addresses">0 to <see cref="CustomerRules.MaxAddresses"/>.</param>
    /// <param name="onSiteContactName">Optional.</param>
    /// <param name="onSiteContactPhone">Optional.</param>
    /// <param name="privateNotes">Optional.</param>
    /// <exception cref="ArgumentException">The Provider id is empty, the time is not UTC, or a field breaks a rule.</exception>
    public static Customer Create(
        Guid providerId,
        DateTimeOffset utcNow,
        string name,
        string email,
        IReadOnlyList<string> phones,
        IReadOnlyList<CustomerAddressInput> addresses,
        string? onSiteContactName,
        string? onSiteContactPhone,
        string? privateNotes)
    {
        if (providerId == Guid.Empty)
        {
            throw new ArgumentException("Provider id is required.", nameof(providerId));
        }

        // SQL Server datetimeoffset keeps any offset as given, so a local time would be stored silently.
        if (utcNow.Offset != TimeSpan.Zero)
        {
            throw new ArgumentException("Time must be in UTC.", nameof(utcNow));
        }

        var customer = new Customer
        {
            // Version 7 GUIDs are time-ordered, which keeps the primary key index compact.
            Id = Guid.CreateVersion7(utcNow),
            ProviderId = providerId,
            CreatedAt = utcNow,
        };
        customer.Apply(name, email, phones, addresses, onSiteContactName, onSiteContactPhone, privateNotes);
        return customer;
    }

    /// <summary>
    /// Replaces the whole card (P-10): every field, and the phone and Address lists (their order becomes the saved
    /// order). A field left empty is cleared. Raises the version. Nothing changes when a field breaks a rule.
    /// </summary>
    /// <param name="name">Required; cleaned up (<see cref="CustomerRules.CleanText"/>), up to 100, letters and <c>- ' .</c>.</param>
    /// <param name="email">Required; trimmed, up to 254. The format is the Application validator's.</param>
    /// <param name="phones">0 to 3 US phone numbers as typed, each normalized to its 10 digits.</param>
    /// <param name="addresses">0 to 3 Addresses; each text required, up to 250; Other needs its label text, up to 20.</param>
    /// <param name="onSiteContactName">Optional; the Name rules.</param>
    /// <param name="onSiteContactPhone">Optional; the Phone rules.</param>
    /// <param name="privateNotes">Optional; trimmed, up to 1,000.</param>
    /// <exception cref="ArgumentException">A field breaks a rule.</exception>
    public void Update(
        string name,
        string email,
        IReadOnlyList<string> phones,
        IReadOnlyList<CustomerAddressInput> addresses,
        string? onSiteContactName,
        string? onSiteContactPhone,
        string? privateNotes)
    {
        Apply(name, email, phones, addresses, onSiteContactName, onSiteContactPhone, privateNotes);
        Version++;
    }

    /// <summary>
    /// Archives the Customer and raises the version. Does nothing when it is already archived, so a repeat changes
    /// neither <see cref="ArchivedAt"/> nor <see cref="Version"/>.
    /// </summary>
    /// <param name="utcNow">The archive time, with a zero offset.</param>
    /// <returns>True when the Customer changed; false when it was already archived.</returns>
    /// <exception cref="ArgumentException">The time is not UTC.</exception>
    public bool Archive(DateTimeOffset utcNow)
    {
        // SQL Server datetimeoffset keeps any offset as given, so a local time would be stored silently.
        if (utcNow.Offset != TimeSpan.Zero)
        {
            throw new ArgumentException("Time must be in UTC.", nameof(utcNow));
        }

        if (IsArchived)
        {
            return false;
        }

        ArchivedAt = utcNow;
        Version++;
        return true;
    }

    /// <summary>
    /// Makes an archived Customer active again and raises the version. Does nothing when it is already active.
    /// </summary>
    /// <returns>True when the Customer changed; false when it was already active.</returns>
    public bool Restore()
    {
        if (!IsArchived)
        {
            return false;
        }

        ArchivedAt = null;
        Version++;
        return true;
    }

    private void Apply(
        string name,
        string email,
        IReadOnlyList<string> phones,
        IReadOnlyList<CustomerAddressInput> addresses,
        string? onSiteContactName,
        string? onSiteContactPhone,
        string? privateNotes)
    {
        ArgumentNullException.ThrowIfNull(phones);
        ArgumentNullException.ThrowIfNull(addresses);

        // Every value is checked before anything is set, so a broken rule leaves the Customer as it was.
        var cleanName = GuardName(name, nameof(name))
            ?? throw new ArgumentException("Name is required.", nameof(name));
        var cleanEmail = GuardEmail(email);
        var numbers = GuardPhones(phones);
        var cleanAddresses = GuardAddresses(addresses);
        var contactName = GuardName(onSiteContactName, nameof(onSiteContactName));
        var contactPhone = CompanyProfileRules.Clean(onSiteContactPhone) is null
            ? null
            : GuardPhone(onSiteContactPhone, nameof(onSiteContactPhone));
        var notes = GuardNotes(privateNotes);

        Name = cleanName;
        Email = cleanEmail;
        OnSiteContactName = contactName;
        OnSiteContactPhone = contactPhone;
        PrivateNotes = notes;
        ReplacePhones(numbers);
        ReplaceAddresses(cleanAddresses);
    }

    // The rows are changed in place by Position, so a row is never deleted and added again with the same key.
    private void ReplacePhones(List<string> numbers)
    {
        _phones.RemoveAll(phone => phone.Position >= numbers.Count);
        for (var position = 0; position < numbers.Count; position++)
        {
            if (_phones.Find(phone => phone.Position == position) is { } existing)
            {
                existing.Number = numbers[position];
            }
            else
            {
                _phones.Add(new CustomerPhone(position, numbers[position]));
            }
        }

        _phones.Sort((left, right) => left.Position.CompareTo(right.Position));
    }

    private void ReplaceAddresses(List<CustomerAddressInput> values)
    {
        _addresses.RemoveAll(address => address.Position >= values.Count);
        for (var position = 0; position < values.Count; position++)
        {
            var value = values[position];
            if (_addresses.Find(address => address.Position == position) is { } existing)
            {
                existing.Set(value.Text!, value.Label, value.OtherLabel);
            }
            else
            {
                _addresses.Add(new CustomerAddress(position, value.Text!, value.Label, value.OtherLabel));
            }
        }

        _addresses.Sort((left, right) => left.Position.CompareTo(right.Position));
    }

    /// <returns>The cleaned name; null when it is empty (the caller decides whether that is allowed).</returns>
    private static string? GuardName(string? name, string parameterName)
    {
        var cleaned = CustomerRules.CleanText(name);
        if (cleaned is null)
        {
            return null;
        }

        if (cleaned.Length > CustomerRules.NameMaxLength)
        {
            throw new ArgumentException($"A name must be at most {CustomerRules.NameMaxLength} characters.", parameterName);
        }

        if (!CustomerRules.IsValidNameText(cleaned))
        {
            throw new ArgumentException("A name has a character that is not allowed.", parameterName);
        }

        return cleaned;
    }

    private static string GuardEmail(string? email)
    {
        var cleaned = CompanyProfileRules.Clean(email) ?? throw new ArgumentException("Email is required.", nameof(email));
        if (cleaned.Length > CustomerRules.EmailMaxLength)
        {
            throw new ArgumentException($"Email must be at most {CustomerRules.EmailMaxLength} characters.", nameof(email));
        }

        return cleaned;
    }

    private static List<string> GuardPhones(IReadOnlyList<string> phones)
    {
        if (phones.Count > CustomerRules.MaxPhones)
        {
            throw new ArgumentException($"At most {CustomerRules.MaxPhones} phone numbers are allowed.", nameof(phones));
        }

        return [.. phones.Select(phone => GuardPhone(phone, nameof(phones)))];
    }

    private static string GuardPhone(string? phone, string parameterName) =>
        CustomerRules.TryNormalizePhone(phone, out var number)
            ? number!
            : throw new ArgumentException("A phone number must be a 10-digit US number.", parameterName);

    private static List<CustomerAddressInput> GuardAddresses(IReadOnlyList<CustomerAddressInput> addresses)
    {
        if (addresses.Count > CustomerRules.MaxAddresses)
        {
            throw new ArgumentException($"At most {CustomerRules.MaxAddresses} Addresses are allowed.", nameof(addresses));
        }

        return [.. addresses.Select(GuardAddress)];
    }

    private static CustomerAddressInput GuardAddress(CustomerAddressInput address)
    {
        ArgumentNullException.ThrowIfNull(address);

        var text = GuardAddressText(address.Text, CustomerRules.AddressMaxLength)
            ?? throw new ArgumentException("An Address text is required.", nameof(address));
        if (!Enum.IsDefined(address.Label))
        {
            throw new ArgumentException("An Address label must be Home, Rental, Work or Other.", nameof(address));
        }

        // The label text belongs to Other only; with any other label it is dropped.
        string? otherLabel = null;
        if (address.Label == CustomerAddressLabel.Other)
        {
            otherLabel = GuardAddressText(address.OtherLabel, CustomerRules.OtherLabelMaxLength)
                ?? throw new ArgumentException("An Address labelled Other needs its label text.", nameof(address));
        }

        return new CustomerAddressInput(text, address.Label, otherLabel);
    }

    private static string? GuardAddressText(string? value, int maxLength)
    {
        var cleaned = CustomerRules.CleanText(value);
        if (cleaned is null)
        {
            return null;
        }

        if (cleaned.Length > maxLength)
        {
            throw new ArgumentException($"An Address text must be at most {maxLength} characters.", nameof(value));
        }

        if (!CustomerRules.IsValidAddressText(cleaned))
        {
            throw new ArgumentException("An Address text has a character that is not allowed.", nameof(value));
        }

        return cleaned;
    }

    private static string? GuardNotes(string? privateNotes)
    {
        var cleaned = CustomerRules.CleanNotes(privateNotes);
        if (cleaned is not null && cleaned.Length > CustomerRules.NotesMaxLength)
        {
            // The notes themselves are never put into the message: they are private.
            throw new ArgumentException(
                $"Private notes must be at most {CustomerRules.NotesMaxLength} characters.", nameof(privateNotes));
        }

        return cleaned;
    }
}