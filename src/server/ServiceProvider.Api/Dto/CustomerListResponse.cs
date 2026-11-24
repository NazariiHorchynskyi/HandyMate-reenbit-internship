using System.Text;
using System.Text.Json.Serialization;

using ServiceProvider.Application.Customers.ListCustomers;

namespace ServiceProvider.Api.Dto;

// The summary stays on one line on purpose: a line break reaches openapi.json as \r\n on Windows and \n on Linux.
/// <summary>The signed-in Provider's active or archived Customers for the Customers tab and the Archived customers screen (Stories 2.2 and 2.3), in an object so later fields do not break the contract.</summary>
/// <param name="Items">The rows, A to Z by name (case ignored), equal names in a stable order; empty when there are none.</param>
/// <param name="ArchivedCount">How many of the Provider's Customers are archived, the same number for both lists; 0 when none.</param>
public sealed record CustomerListResponse(
    IReadOnlyList<CustomerListItemResponse> Items,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] int ArchivedCount)
{
    public static CustomerListResponse From(CustomerList list)
    {
        ArgumentNullException.ThrowIfNull(list);

        return new CustomerListResponse([.. list.Items.Select(CustomerListItemResponse.From)], list.ArchivedCount);
    }
}

/// <summary>One row of the Customer list. It never carries the On-site contact or the private notes.</summary>
/// <param name="Id">The Customer id.</param>
/// <param name="Name">A person's first and last name, or a business name, in its cleaned-up form.</param>
/// <param name="Email">The email in its cleaned-up form, e.g. <c>linda@example.com</c>; always set.</param>
/// <param name="Phones">Every phone number as 10 digits, e.g. <c>5552345678</c>, in their saved order; empty when none. The client searches and formats them.</param>
/// <param name="FirstAddress">The text of the first Address in the saved order, e.g. <c>12 Main St, Apt #4</c>; null when there are no Addresses.</param>
public sealed record CustomerListItemResponse(Guid Id, string Name, string Email, IReadOnlyList<string> Phones, string? FirstAddress)
{
    public static CustomerListItemResponse From(CustomerListItem item)
    {
        ArgumentNullException.ThrowIfNull(item);

        return new CustomerListItemResponse(item.Id, item.Name, item.Email, item.Phones, item.FirstAddress);
    }

    // ToString() shows the id only: the rest is personal data, and an accidental log must not carry it.
    private bool PrintMembers(StringBuilder builder)
    {
        builder.Append("Id = ").Append(Id);
        return true;
    }
}