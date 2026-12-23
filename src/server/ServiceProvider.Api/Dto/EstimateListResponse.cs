using System.Text;
using System.Text.Json.Serialization;

using ServiceProvider.Application.Estimates.ListEstimates;
using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Api.Dto;

// The summaries stay on one line on purpose: a line break reaches openapi.json as \r\n on Windows and \n on Linux.
/// <summary>Every Estimate of the signed-in Provider for the Estimates tab (Story 4.13), in an object so later fields do not break the contract.</summary>
/// <param name="Items">The rows, by the day made, newest first; Estimates of the same day by number, highest first; empty when there are none.</param>
public sealed record EstimateListResponse(IReadOnlyList<EstimateListItemResponse> Items)
{
    public static EstimateListResponse From(IReadOnlyList<EstimateListItem> items)
    {
        ArgumentNullException.ThrowIfNull(items);

        return new EstimateListResponse([.. items.Select(EstimateListItemResponse.From)]);
    }
}

/// <summary>One row of the Estimates list.</summary>
/// <param name="Id">The Estimate id.</param>
/// <param name="Number">The number in the Provider's sequence, e.g. <c>E-0001</c>.</param>
/// <param name="Status"><c>Draft</c>, <c>Approved</c>, <c>NotApproved</c> or <c>Canceled</c>.</param>
/// <param name="CreatedOn">The day the Estimate was made in the Provider's time zone, e.g. <c>2026-11-29</c>.</param>
/// <param name="Total">The stored total, tax included.</param>
/// <param name="JobId">The Job the Estimate was made in.</param>
/// <param name="JobTitle">The Job's description: the current one while the Estimate is open (<c>Draft</c> or <c>NotApproved</c>), after that the one kept at the approval, or at the cancel for one that was never approved (a cancel after an approval keeps the details of the approval).</param>
/// <param name="CustomerName">The Customer's name, chosen as <c>jobTitle</c>.</param>
/// <param name="Address">The Job's address, chosen as <c>jobTitle</c>; null when none.</param>
public sealed record EstimateListItemResponse(
    Guid Id,
    string Number,
    [property: JsonConverter(typeof(JsonStringEnumConverter<EstimateStatus>))] EstimateStatus Status,
    DateOnly CreatedOn,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal Total,
    Guid JobId,
    string JobTitle,
    string CustomerName,
    string? Address)
{
    public static EstimateListItemResponse From(EstimateListItem item)
    {
        ArgumentNullException.ThrowIfNull(item);

        return new EstimateListItemResponse(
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