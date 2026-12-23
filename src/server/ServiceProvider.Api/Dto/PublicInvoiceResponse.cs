using System.Text.Json.Serialization;

using ServiceProvider.Application.Invoices.PublicInvoices;
using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Api.Dto;

/// <summary>The Invoice as the Customer sees it through the link: no status, Notes, Provider email, Expenses, Profit or ids.</summary>
/// <param name="Number">The number in the Provider's sequence, e.g. <c>I-0001</c>.</param>
/// <param name="JobTitle">The Job's description: the current one while the Invoice is open (<c>Pending</c> or <c>Rejected</c>), the one kept at the payment once it is <c>Paid</c>.</param>
/// <param name="CreatedOn">The day the Invoice was made in the Provider's time zone, e.g. <c>2026-12-01</c>.</param>
/// <param name="Company">The company block, read live from the Provider's profile.</param>
/// <param name="Customer">The "For" card.</param>
/// <param name="Items">The Line items in the order they were entered in.</param>
/// <param name="Subtotal">The sum of unit price times quantity in USD, without tax.</param>
/// <param name="TaxName">The tax name; null with no Taxable Line item or when the settings had no name.</param>
/// <param name="TaxRate">The tax rate in percent, e.g. <c>8.875</c>; null with no Taxable Line item.</param>
/// <param name="Tax">The tax on the Taxable Line items, rounded half-up to the cent; null with no Taxable Line item.</param>
/// <param name="Total">The subtotal plus the tax in USD.</param>
/// <param name="Version">The edit version; the page polls the version route and reloads when it changes. While the Invoice is open, an edit of the Job title, the Job address, or the Customer's name or first phone raises it too.</param>
/// <param name="PaidOn">The day the Customer paid; null until then.</param>
/// <param name="PaymentMethod"><c>Online</c> (the Customer paid through the link) or <c>Cash</c> (the Provider recorded it); null until the Invoice is Paid (BUG-058).</param>
/// <param name="RejectedOn">The day the Customer rejected the Invoice; null until then, and again after the Provider revised it.</param>
/// <param name="CustomerComment">The Customer's comment with a rejection; only while <c>rejectedOn</c> is set, else null, so a revise hides it.</param>
public sealed record PublicInvoiceResponse(
    string Number,
    string JobTitle,
    DateOnly CreatedOn,
    DocumentCompanyResponse Company,
    PublicInvoiceCustomerResponse Customer,
    IReadOnlyList<PublicInvoiceItemResponse> Items,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal Subtotal,
    string? TaxName,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal? TaxRate,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal? Tax,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal Total,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] int Version,
    DateOnly? PaidOn,
    [property: JsonConverter(typeof(JsonStringEnumConverter<PaymentMethod>))] PaymentMethod? PaymentMethod,
    DateOnly? RejectedOn,
    string? CustomerComment)
{
    public static PublicInvoiceResponse From(PublicInvoiceView view)
    {
        ArgumentNullException.ThrowIfNull(view);

        return new PublicInvoiceResponse(
            view.Number,
            view.JobTitle,
            view.CreatedOn,
            DocumentCompanyResponse.From(view.Company),
            new PublicInvoiceCustomerResponse(view.CustomerName, view.Address, view.CustomerPhone),
            [.. view.Items.Select(PublicInvoiceItemResponse.From)],
            view.Subtotal,
            view.TaxName,
            view.TaxRate,
            view.Tax,
            view.Total,
            view.Version,
            view.PaidOn,
            view.PaymentMethod,
            view.RejectedOn,
            view.CustomerComment);
    }
}