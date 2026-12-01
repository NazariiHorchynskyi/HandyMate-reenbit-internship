using System.Text.Json.Serialization;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Api.Dto;

/// <summary>An Estimate, as <c>POST /api/jobs/{jobId}/estimates</c> and <c>GET /api/estimates/{id}</c> return it.</summary>
/// <param name="Id">The Estimate id.</param>
/// <param name="JobId">The Job the Estimate was made in.</param>
/// <param name="Number">The number in the Provider's sequence, e.g. <c>E-0001</c>.</param>
/// <param name="Status"><c>Draft</c> for a new Estimate; later <c>Approved</c>, <c>NotApproved</c> or <c>Canceled</c>.</param>
/// <param name="CreatedOn">The day the Estimate was made in the Provider's time zone, e.g. <c>2026-12-01</c>.</param>
/// <param name="CustomerName">The Customer's name, copied when the Estimate was made.</param>
/// <param name="CustomerPhone">The Customer's first phone as 10 digits, copied when the Estimate was made; null when the Customer had none. The client formats it.</param>
/// <param name="Address">The Job's address, copied when the Estimate was made; null when none.</param>
/// <param name="JobDescription">The Job's description, read live.</param>
/// <param name="Version">The edit-conflict version: 0 for a new Estimate.</param>
/// <param name="Items">The Line items in the order they were entered in.</param>
/// <param name="Company">The company block, read live from the Provider's profile.</param>
public sealed record EstimateResponse(
    Guid Id,
    Guid JobId,
    string Number,
    [property: JsonConverter(typeof(JsonStringEnumConverter<EstimateStatus>))] EstimateStatus Status,
    DateOnly CreatedOn,
    string CustomerName,
    string? CustomerPhone,
    string? Address,
    string JobDescription,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] int Version,
    IReadOnlyList<EstimateItemResponse> Items,
    EstimateCompanyResponse Company)
{
    public static EstimateResponse From(EstimateDetails estimate)
    {
        ArgumentNullException.ThrowIfNull(estimate);

        return new EstimateResponse(
            estimate.Id,
            estimate.JobId,
            estimate.Number,
            estimate.Status,
            estimate.CreatedOn,
            estimate.CustomerName,
            estimate.CustomerPhone,
            estimate.Address,
            estimate.JobDescription,
            estimate.Version,
            [.. estimate.Items.Select(EstimateItemResponse.From)],
            EstimateCompanyResponse.From(estimate.Company));
    }
}