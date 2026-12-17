using System.Text.Json.Serialization;

using ServiceProvider.Application.Invoices;
using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Api.Dto;

/// <summary>The Invoice of a Job, as <c>GET /api/jobs/{id}</c> shows it (Story 5.1).</summary>
/// <param name="Id">The Invoice id.</param>
/// <param name="Number">The number in the Provider's Invoice sequence, e.g. <c>I-0001</c>.</param>
/// <param name="Status"><c>Pending</c> for a new Invoice; later <c>Rejected</c>, <c>Paid</c> or <c>Canceled</c>.</param>
/// <param name="CreatedOn">The day the Invoice was made in the Provider's time zone, e.g. <c>2026-12-07</c>.</param>
/// <param name="Subtotal">The stored total without the sales tax, in USD: what the Job Profit is worked out from.</param>
/// <param name="Total">The stored total in USD, copied from the approved Estimate.</param>
/// <param name="Version">The edit-conflict version of the Invoice as read now.</param>
public sealed record InvoiceSummaryResponse(
    Guid Id,
    string Number,
    [property: JsonConverter(typeof(JsonStringEnumConverter<InvoiceStatus>))] InvoiceStatus Status,
    DateOnly CreatedOn,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal Subtotal,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal Total,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] int Version)
{
    public static InvoiceSummaryResponse From(InvoiceSummary summary)
    {
        ArgumentNullException.ThrowIfNull(summary);

        return new InvoiceSummaryResponse(summary.Id, summary.Number, summary.Status, summary.CreatedOn, summary.Subtotal, summary.Total, summary.Version);
    }
}