using System.Text.Json.Serialization;

using ServiceProvider.Application.Estimates.PublicEstimates;

namespace ServiceProvider.Api.Dto;

/// <summary>The Estimate as the Customer sees it through the link: no status, Notes, Provider email, Expenses, Profit or ids.</summary>
/// <param name="Number">The number in the Provider's sequence, e.g. <c>E-0001</c>.</param>
/// <param name="JobTitle">The Job's description: the current one while the Estimate is open (<c>Draft</c> or <c>NotApproved</c>), after that the one kept at the approval, or at the cancel for one that was never approved (a cancel after an approval keeps the details of the approval).</param>
/// <param name="CreatedOn">The day the Estimate was made in the Provider's time zone, e.g. <c>2026-12-01</c>.</param>
/// <param name="Company">The company block, read live from the Provider's profile.</param>
/// <param name="Customer">The "For" card.</param>
/// <param name="Items">The Line items in the order they were entered in.</param>
/// <param name="Subtotal">The sum of unit price times quantity in USD, without tax.</param>
/// <param name="TaxName">The tax name; null with no Taxable Line item or when the settings had no name.</param>
/// <param name="TaxRate">The tax rate in percent, e.g. <c>8.875</c>; null with no Taxable Line item.</param>
/// <param name="Tax">The tax on the Taxable Line items, rounded half-up to the cent; null with no Taxable Line item.</param>
/// <param name="Total">The subtotal plus the tax in USD.</param>
/// <param name="Version">The edit version; the page polls the version route and reloads when it changes. An edit of the Job or the Customer does not raise it.</param>
/// <param name="ApprovedOn">The day the Customer approved the Estimate (Story 4.8); null until then.</param>
/// <param name="NotApprovedOn">The day the Customer did not approve the Estimate (Story 4.9); null until then, and again after the Provider revised it (Story 4.11).</param>
/// <param name="CustomerComment">The Customer's comment with a rejection (Story 4.9); only while <c>notApprovedOn</c> is set, else null, so a revise hides it (Story 4.11).</param>
public sealed record PublicEstimateResponse(
    string Number,
    string JobTitle,
    DateOnly CreatedOn,
    DocumentCompanyResponse Company,
    PublicEstimateCustomerResponse Customer,
    IReadOnlyList<PublicEstimateItemResponse> Items,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal Subtotal,
    string? TaxName,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal? TaxRate,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal? Tax,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal Total,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] int Version,
    DateOnly? ApprovedOn,
    DateOnly? NotApprovedOn,
    string? CustomerComment)
{
    public static PublicEstimateResponse From(PublicEstimateView view)
    {
        ArgumentNullException.ThrowIfNull(view);

        return new PublicEstimateResponse(
            view.Number,
            view.JobTitle,
            view.CreatedOn,
            DocumentCompanyResponse.From(view.Company),
            new PublicEstimateCustomerResponse(view.CustomerName, view.Address, view.CustomerPhone),
            [.. view.Items.Select(PublicEstimateItemResponse.From)],
            view.Subtotal,
            view.TaxName,
            view.TaxRate,
            view.Tax,
            view.Total,
            view.Version,
            view.ApprovedOn,
            view.NotApprovedOn,
            view.CustomerComment);
    }
}