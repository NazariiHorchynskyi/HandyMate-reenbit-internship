using System.Text;
using System.Text.Json.Serialization;

using ServiceProvider.Application.Invoices.ListInvoices;
using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Api.Dto;

// The summaries stay on one line on purpose: a line break reaches openapi.json as \r\n on Windows and \n on Linux.
/// <summary>Every Invoice of the signed-in Provider for the Invoices tab (Story 5.5), in an object so later fields do not break the contract.</summary>
/// <param name="Items">The rows, by the day made, newest first; Invoices of the same day by number, highest first; empty when there are none.</param>
public sealed record InvoiceListResponse(IReadOnlyList<InvoiceListItemResponse> Items)
{
    public static InvoiceListResponse From(IReadOnlyList<InvoiceListItem> items)
    {
        ArgumentNullException.ThrowIfNull(items);

        return new InvoiceListResponse([.. items.Select(InvoiceListItemResponse.From)]);
    }
}

/// <summary>One row of the Invoices list.</summary>
/// <param name="Id">The Invoice id.</param>
/// <param name="Number">The number in the Provider's sequence, e.g. <c>I-0001</c>.</param>
/// <param name="Status"><c>Pending</c>, <c>Rejected</c>, <c>Paid</c> or <c>Canceled</c>.</param>
/// <param name="CreatedOn">The day the Invoice was made in the Provider's time zone, e.g. <c>2026-11-29</c>.</param>
/// <param name="Total">The stored total, tax included.</param>
/// <param name="JobId">The Job the Invoice belongs to.</param>
/// <param name="JobTitle">The Job's description: the current one while the Invoice is open (<c>Pending</c> or <c>Rejected</c>), the one kept when it was paid or canceled after that.</param>
/// <param name="CustomerName">The Customer's name, chosen as <c>jobTitle</c>.</param>
/// <param name="Address">The Job's address, chosen as <c>jobTitle</c>; null when none.</param>
public sealed record InvoiceListItemResponse(
    Guid Id,
    string Number,
    [property: JsonConverter(typeof(JsonStringEnumConverter<InvoiceStatus>))] InvoiceStatus Status,
    DateOnly CreatedOn,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal Total,
    Guid JobId,
    string JobTitle,
    string CustomerName,
    string? Address)
{
    public static InvoiceListItemResponse From(InvoiceListItem item)
    {
        ArgumentNullException.ThrowIfNull(item);

        return new InvoiceListItemResponse(
            item.Id,
            item.Number,
            item.Status,
            item.CreatedOn,
            item.Total,
            item.JobId,
            item.JobTitle,
            item.CustomerName,
            item.Address);
    }

    // ToString() shows the id only: the rest is personal data, and an accidental log must not carry it.
    private bool PrintMembers(StringBuilder builder)
    {
        builder.Append("Id = ").Append(Id);
        return true;
    }
}