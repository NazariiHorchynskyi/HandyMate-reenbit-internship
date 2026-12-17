using System.Text.Json.Serialization;

using ServiceProvider.Application.Customers.GetCustomer;
using ServiceProvider.Domain.Customers;

namespace ServiceProvider.Api.Dto;

/// <summary>A Customer card (P-10), with the private notes. Only the Customer card endpoints return it.</summary>
/// <param name="Id">The Customer id.</param>
/// <param name="Name">A person's first and last name, or a business name, in its cleaned-up form.</param>
/// <param name="Email">The email, as saved.</param>
/// <param name="Phones">The phone numbers as 10 digits, e.g. <c>5552345678</c>, in their saved order; empty when none. The client formats them.</param>
/// <param name="Addresses">The Addresses in their saved order; empty when none.</param>
/// <param name="OnSiteContactName">The On-site contact's name; null when none.</param>
/// <param name="OnSiteContactPhone">The On-site contact's phone as 10 digits; null when none.</param>
/// <param name="PrivateNotes">"Notes (only you see these)"; null when none. Never shown outside the Customer card.</param>
/// <param name="Version">The edit-conflict version: 0 for a new card, raised by 1 on every edit, archive and restore; send it back with <c>PUT</c>.</param>
/// <param name="ArchivedAt">When the Customer was archived (UTC); null while it is active.</param>
/// <param name="CanBeDeleted">Whether the client offers <c>DELETE</c>: the Customer has no Jobs and is not archived. False means they can only be archived.</param>
public sealed record CustomerResponse(
    Guid Id,
    string Name,
    string Email,
    IReadOnlyList<string> Phones,
    IReadOnlyList<CustomerAddressResponse> Addresses,
    string? OnSiteContactName,
    string? OnSiteContactPhone,
    string? PrivateNotes,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] int Version,
    DateTimeOffset? ArchivedAt,
    bool CanBeDeleted)
{
    public static CustomerResponse From(CustomerDetails customer)
    {
        ArgumentNullException.ThrowIfNull(customer);

        return new CustomerResponse(
            customer.Id,
            customer.Name,
            customer.Email,
            customer.Phones,
            [.. customer.Addresses.Select(address => new CustomerAddressResponse(address.Text, address.Label, address.OtherLabel))],
            customer.OnSiteContactName,
            customer.OnSiteContactPhone,
            customer.PrivateNotes,
            customer.Version,
            customer.ArchivedAt,
            customer.CanBeDeleted);
    }
}

/// <summary>One Address of a Customer card.</summary>
/// <param name="Text">The Address as one line of text, in its cleaned-up form, e.g. <c>12 Main St, Apt #4</c>.</param>
/// <param name="Label"><c>Home</c>, <c>Rental</c>, <c>Work</c> or <c>Other</c>.</param>
/// <param name="OtherLabel">The label text with <c>Other</c>, e.g. <c>Lake house</c>; null with any other label.</param>
public sealed record CustomerAddressResponse(
    string Text,
    [property: JsonConverter(typeof(JsonStringEnumConverter<CustomerAddressLabel>))] CustomerAddressLabel Label,
    string? OtherLabel);