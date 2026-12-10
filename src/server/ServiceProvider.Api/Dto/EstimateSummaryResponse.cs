using System.Text.Json.Serialization;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Api.Dto;

/// <summary>The Estimate of a Job, as <c>GET /api/jobs/{id}</c> shows it.</summary>
/// <param name="Id">The Estimate id.</param>
/// <param name="Number">The number in the Provider's sequence, e.g. <c>E-0001</c>.</param>
/// <param name="Status"><c>Draft</c>, <c>Approved</c>, <c>NotApproved</c> or <c>Canceled</c>.</param>
/// <param name="CreatedOn">The day the Estimate was made in the Provider's time zone, e.g. <c>2026-12-01</c>.</param>
/// <param name="Total">The stored total in USD: the subtotal plus the tax.</param>
/// <param name="Version">The edit-conflict version of the Estimate as read now; send it with a <c>PUT</c> or <c>DELETE</c> of the Estimate.</param>
public sealed record EstimateSummaryResponse(
    Guid Id,
    string Number,
    [property: JsonConverter(typeof(JsonStringEnumConverter<EstimateStatus>))] EstimateStatus Status,
    DateOnly CreatedOn,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal Total,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] int Version)
{
    public static EstimateSummaryResponse From(EstimateSummary summary)
    {
        ArgumentNullException.ThrowIfNull(summary);

        return new EstimateSummaryResponse(summary.Id, summary.Number, summary.Status, summary.CreatedOn, summary.Total, summary.Version);
    }
}