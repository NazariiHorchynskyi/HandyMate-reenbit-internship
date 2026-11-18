using System.Text;

using ServiceProvider.Application.Customers.ListCustomers;

namespace ServiceProvider.Api.Dto;

// The summary stays on one line on purpose: a line break reaches openapi.json as \r\n on Windows and \n on Linux.
/// <summary>The signed-in Provider's Customers for the Customers tab (Story 2.2), in an object so later fields do not break the contract.</summary>
/// <param name="Items">The rows, A to Z by name (case ignored), equal names in a stable order; empty when there are none.</param>
public sealed record CustomerListResponse(IReadOnlyList<CustomerListItemResponse> Items)
{
    public static CustomerListResponse From(IReadOnlyList<CustomerListItem> items)
    {
        ArgumentNullException.ThrowIfNull(items);

        return new CustomerListResponse([.. items.Select(CustomerListItemResponse.From)]);
    }
}

/// <summary>One row of the Customer list. It never carries the email, the On-site contact or the private notes.</summary>
/// <param name="Id">The Customer id.</param>
/// <param name="Name">A person's first and last name, or a business name, in its cleaned-up form.</param>
/// <param name="Phones">Every phone number as 10 digits, e.g. <c>5552345678</c>, in their saved order; empty when none. The client searches and formats them.</param>
/// <param name="FirstAddress">The text of the first Address in the saved order, e.g. <c>12 Main St, Apt #4</c>; null when there are no Addresses.</param>
public sealed record CustomerListItemResponse(Guid Id, string Name, IReadOnlyList<string> Phones, string? FirstAddress)
{
    public static CustomerListItemResponse From(CustomerListItem item)
    {
        ArgumentNullException.ThrowIfNull(item);

        return new CustomerListItemResponse(item.Id, item.Name, item.Phones, item.FirstAddress);
    }

    // ToString() shows the id only: the rest is personal data, and an accidental log must not carry it.
    private bool PrintMembers(StringBuilder builder)
    {
        builder.Append("Id = ").Append(Id);
        return true;
    }
}