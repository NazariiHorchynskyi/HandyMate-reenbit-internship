using System.Text.Json.Serialization;

using ServiceProvider.Application.Invoices;
using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Api.Dto;

/// <summary>An Invoice, as <c>GET /api/invoices/{id}</c> returns it (Story 5.1). Its Line items, tax and money are copied from the approved Estimate, or worked out from the Line items sent and the Provider's Tax settings when it is made directly, edited or revised.</summary>
/// <param name="Id">The Invoice id.</param>
/// <param name="JobId">The Job of the Invoice.</param>
/// <param name="Number">The number in the Provider's Invoice sequence, e.g. <c>I-0001</c>.</param>
/// <param name="Status"><c>Pending</c> for a new Invoice; later <c>Rejected</c>, <c>Paid</c> or <c>Canceled</c>.</param>
/// <param name="CreatedOn">The day the Invoice was made in the Provider's time zone, e.g. <c>2026-12-07</c>: the approval day for one made by an approval.</param>
/// <param name="CustomerName">The Customer's name: the current one while the Invoice is open (<c>Pending</c> or <c>Rejected</c>), the one kept when it was paid or canceled after that.</param>
/// <param name="CustomerPhone">The Customer's first phone as 10 digits, chosen as <c>customerName</c>; null when the Customer has none. The client formats it.</param>
/// <param name="Address">The Job's address, chosen as <c>customerName</c>; null when none.</param>
/// <param name="JobDescription">The Job's description (the Job title), chosen as <c>customerName</c>.</param>
/// <param name="Subtotal">The stored sum of unit price times quantity of the Line items in USD, without tax.</param>
/// <param name="TaxName">The stored tax name; null with no Taxable Line item or no name.</param>
/// <param name="TaxRate">The stored tax rate in percent, e.g. <c>8.875</c>; null with no Taxable Line item.</param>
/// <param name="Tax">The stored tax on the Taxable Line items in USD; null with no Taxable Line item.</param>
/// <param name="Total">The stored subtotal plus the tax in USD.</param>
/// <param name="Version">The edit-conflict version: 0 for a new Invoice, raised by each edit and each status change, and, while the Invoice is open, by an edit of the Job title, the Job address, or the Customer's name or first phone.</param>
/// <param name="Items">The Line items in the order they were entered in.</param>
/// <param name="Company">The company block, read live from the Provider's profile, as on the Estimate (Story 5.3).</param>
/// <param name="Link">The full link of the Customer's page, e.g. <c>https://app.example.com/i/{token}</c>, while it works; null when never generated or expired (Story 5.3).</param>
/// <param name="LinkExpiresAt">When the link stops working: 7 × 24 hours after the Generate link that made or renewed it; still returned after it passed; null when there is no link time (Story 5.3).</param>
/// <param name="PaidOn">The day the Invoice was paid (by the Customer through the link, or recorded by the Provider), in the Provider's time zone, e.g. <c>2026-12-11</c>; null until the Invoice is Paid (Story 5.9).</param>
/// <param name="PaymentMethod"><c>Online</c> (the Customer paid through the link) or <c>Cash</c> (the Provider recorded it); null until the Invoice is Paid (Story 5.9).</param>
/// <param name="RejectedOn">The day the Customer rejected the Invoice, as stored, in the Provider's time zone; null when it was never rejected or after Move to Active or Revise (Story 5.10).</param>
/// <param name="CustomerComment">The Customer's comment with the rejection, as plain text; set only while <c>rejectedOn</c> is set, so null after a Revise (Story 5.10).</param>
public sealed record InvoiceResponse(
    Guid Id,
    Guid JobId,
    string Number,
    [property: JsonConverter(typeof(JsonStringEnumConverter<InvoiceStatus>))] InvoiceStatus Status,
    DateOnly CreatedOn,
    string CustomerName,
    string? CustomerPhone,
    string? Address,
    string JobDescription,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal Subtotal,
    string? TaxName,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal? TaxRate,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal? Tax,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal Total,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] int Version,
    IReadOnlyList<InvoiceItemResponse> Items,
    DocumentCompanyResponse Company,
    string? Link,
    DateTimeOffset? LinkExpiresAt,
    DateOnly? PaidOn,
    [property: JsonConverter(typeof(JsonStringEnumConverter<PaymentMethod>))] PaymentMethod? PaymentMethod,
    DateOnly? RejectedOn,
    string? CustomerComment)
{
    public static InvoiceResponse From(InvoiceDetails invoice)
    {
        ArgumentNullException.ThrowIfNull(invoice);

        return new InvoiceResponse(
            invoice.Id,
            invoice.JobId,
            invoice.Number,
            invoice.Status,
            invoice.CreatedOn,
            invoice.CustomerName,
            invoice.CustomerPhone,
            invoice.Address,
            invoice.JobDescription,
            invoice.Subtotal,
            invoice.TaxName,
            invoice.TaxRate,
            invoice.Tax,
            invoice.Total,
            invoice.Version,
            [.. invoice.Items.Select(InvoiceItemResponse.From)],
            DocumentCompanyResponse.From(invoice.Company),
            invoice.Link,
            invoice.LinkExpiresAt,
            invoice.PaidOn,
            invoice.PaymentMethod,
            invoice.RejectedOn,
            invoice.CustomerComment);
    }
}