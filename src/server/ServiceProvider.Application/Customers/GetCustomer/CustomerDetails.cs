using System.Text;

using ServiceProvider.Domain.Customers;

namespace ServiceProvider.Application.Customers.GetCustomer;

/// <summary>
/// The full Customer card (P-10), as returned by the create, read and edit endpoints. The only read model that carries
/// <see cref="PrivateNotes"/>: list rows, Documents, emails and Customer links get types of their own without it
/// (Design Note 2.1-T2).
/// </summary>
/// <param name="Id">The Customer id.</param>
/// <param name="Name">First and last name, cleaned up.</param>
/// <param name="Email">The email, as saved.</param>
/// <param name="Phones">The phone numbers as 10 digits, in their saved order; empty when none.</param>
/// <param name="Addresses">The Addresses in their saved order; empty when none.</param>
/// <param name="OnSiteContactName">The On-site contact's name; null when none.</param>
/// <param name="OnSiteContactPhone">The On-site contact's phone as 10 digits; null when none.</param>
/// <param name="PrivateNotes">The Provider's private notes; null when none. Never logged.</param>
/// <param name="Version">The edit-conflict version; an edit sends it back.</param>
/// <param name="ArchivedAt">When the Customer was archived (UTC); null while it is active.</param>
/// <param name="CanBeDeleted">Whether the Customer can be deleted now (Story 2.3): they have no Jobs and are not archived.</param>
public sealed record CustomerDetails(
    Guid Id,
    string Name,
    string Email,
    IReadOnlyList<string> Phones,
    IReadOnlyList<CustomerAddressDetails> Addresses,
    string? OnSiteContactName,
    string? OnSiteContactPhone,
    string? PrivateNotes,
    int Version,
    DateTimeOffset? ArchivedAt,
    bool CanBeDeleted)
{
    /// <summary>The card of a loaded Customer. The one place that works out <see cref="CanBeDeleted"/>.</summary>
    /// <param name="customer">The loaded Customer.</param>
    /// <param name="hasJobs">Whether the Customer has a Job, in any status. Required, so no answer can forget it.</param>
    public static CustomerDetails From(Customer customer, bool hasJobs)
    {
        ArgumentNullException.ThrowIfNull(customer);

        // A stub: hasJobs is not read yet.
        _ = hasJobs;

        return new CustomerDetails(
            customer.Id,
            customer.Name,
            customer.Email,
            [.. customer.Phones.Select(phone => phone.Number)],
            [.. customer.Addresses.Select(address => new CustomerAddressDetails(address.Text, address.Label, address.OtherLabel))],
            customer.OnSiteContactName,
            customer.OnSiteContactPhone,
            customer.PrivateNotes,
            customer.Version,
            customer.ArchivedAt,
            CanBeDeleted: false);
    }

    // ToString() shows the id and the version only: the rest is personal data, and an accidental log must not carry it.
    private bool PrintMembers(StringBuilder builder)
    {
        builder.Append("Id = ").Append(Id).Append(", Version = ").Append(Version);
        return true;
    }
}

/// <summary>One Address of a Customer card.</summary>
/// <param name="Text">The Address as one line of text, cleaned up.</param>
/// <param name="Label">Home, Rental, Work or Other.</param>
/// <param name="OtherLabel">The label text with Other; null with any other label.</param>
public sealed record CustomerAddressDetails(string Text, CustomerAddressLabel Label, string? OtherLabel);