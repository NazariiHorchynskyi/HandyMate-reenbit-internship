using System.Text.Json.Serialization;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Api.Dto;

/// <summary>An Estimate, as <c>POST /api/jobs/{jobId}/estimates</c>, <c>GET /api/estimates/{id}</c>, <c>PUT /api/estimates/{id}</c> and <c>POST /api/estimates/{id}/link</c> return it.</summary>
/// <param name="Id">The Estimate id.</param>
/// <param name="JobId">The Job the Estimate was made in.</param>
/// <param name="Number">The number in the Provider's sequence, e.g. <c>E-0001</c>.</param>
/// <param name="Status"><c>Draft</c> for a new Estimate; later <c>Approved</c>, <c>NotApproved</c> or <c>Canceled</c>.</param>
/// <param name="CreatedOn">The day the Estimate was made in the Provider's time zone, e.g. <c>2026-12-01</c>.</param>
/// <param name="CustomerName">The Customer's name: the current one while the Estimate is open (<c>Draft</c> or <c>NotApproved</c>), after that the one kept at the approval, or at the cancel for one that was never approved (a cancel after an approval keeps the details of the approval).</param>
/// <param name="CustomerPhone">The Customer's first phone as 10 digits, chosen as <c>customerName</c>; null when the Customer has none. The client formats it.</param>
/// <param name="Address">The Job's address, chosen as <c>customerName</c>; null when none.</param>
/// <param name="JobDescription">The Job's description (the Job title), chosen as <c>customerName</c>.</param>
/// <param name="Subtotal">The sum of unit price times quantity of the Line items in USD, without tax, as of the last edit.</param>
/// <param name="TaxName">The Provider's tax name copied when the Estimate was made and again at each edit; null with no Taxable Line item or when the settings had no name.</param>
/// <param name="TaxRate">The Provider's tax rate in percent copied when the Estimate was made and again at each edit, e.g. <c>8.875</c>; null with no Taxable Line item.</param>
/// <param name="Tax">The tax on the Taxable Line items, rounded half-up to the cent, as of the last edit; null with no Taxable Line item.</param>
/// <param name="Total">The subtotal plus the tax in USD.</param>
/// <param name="Version">The edit-conflict version: 0 for a new Estimate, raised by each edit and each status change, and, while the Estimate is open, by an edit of the Job title, the Job address, or the Customer's name or first phone.</param>
/// <param name="Items">The Line items in the order they were entered in; their ids are new after every edit.</param>
/// <param name="Company">The company block, read live from the Provider's profile.</param>
/// <param name="Link">The full link of the Customer's page, e.g. <c>https://app.example.com/e/{token}</c>, while it works, also on an Estimate that is no longer a Draft; null when never generated, expired, or after the Job was moved back to Active.</param>
/// <param name="LinkExpiresAt">When the link stops working: 7 × 24 hours after the Generate link that made or renewed it, or after the revise of a Not approved Estimate (Story 4.11); still returned after it passed; null when there is no link time.</param>
/// <param name="ApprovedOn">The day the Customer approved the Estimate, in the Provider's time zone (Story 4.8); null until then.</param>
/// <param name="NotApprovedOn">The day the Customer rejected the Estimate, in the Provider's time zone (Story 4.9); null until then, and again after a revise (Story 4.11).</param>
/// <param name="CustomerComment">The Customer's comment with a rejection (Story 4.9); only while <c>notApprovedOn</c> is set (also on a Canceled Estimate), else null, so a revise hides it (Story 4.11).</param>
/// <param name="HasInvoice">True when the Estimate's Job has an Invoice, in any status (Story 5.4): Edit, Delete and Revise are then refused with <c>estimate.invoiced</c>.</param>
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
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal Subtotal,
    string? TaxName,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal? TaxRate,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal? Tax,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal Total,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] int Version,
    IReadOnlyList<EstimateItemResponse> Items,
    DocumentCompanyResponse Company,
    string? Link,
    DateTimeOffset? LinkExpiresAt,
    DateOnly? ApprovedOn,
    DateOnly? NotApprovedOn,
    string? CustomerComment,
    bool HasInvoice)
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
            estimate.Subtotal,
            estimate.TaxName,
            estimate.TaxRate,
            estimate.Tax,
            estimate.Total,
            estimate.Version,
            [.. estimate.Items.Select(EstimateItemResponse.From)],
            DocumentCompanyResponse.From(estimate.Company),
            estimate.Link,
            estimate.LinkExpiresAt,
            estimate.ApprovedOn,
            estimate.NotApprovedOn,
            estimate.CustomerComment,
            estimate.HasInvoice);
    }
}