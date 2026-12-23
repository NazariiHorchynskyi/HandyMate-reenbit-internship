using System.Text;

using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Application.Estimates.ListEstimates;

/// <summary>
/// One row of the Estimates list (Story 4.13, Design Note 4.13-T1): what the Estimates tab shows and searches. No Line items.
/// </summary>
/// <param name="Id">The Estimate id.</param>
/// <param name="Number">The number in the Provider's sequence, e.g. <c>E-0001</c>.</param>
/// <param name="Status">The Estimate's status.</param>
/// <param name="CreatedOn">The day the Estimate was made, in the Provider's time zone.</param>
/// <param name="Total">The stored total, tax included.</param>
/// <param name="JobId">The Job the Estimate was made in.</param>
/// <param name="JobTitle">The Job's description, chosen as the name.</param>
/// <param name="CustomerName">The Customer's name: the current one while the Estimate is open, its own copy once closed (BUG-054).</param>
/// <param name="Address">The Job's address, chosen as the name; null when none.</param>
public sealed record EstimateListItem(
    Guid Id,
    string Number,
    EstimateStatus Status,
    DateOnly CreatedOn,
    decimal Total,
    Guid JobId,
    string JobTitle,
    string CustomerName,
    string? Address)
{
    // ToString() shows the id only: the rest is personal data, and an accidental log must not carry it.
    private bool PrintMembers(StringBuilder builder)
    {
        builder.Append("Id = ").Append(Id);
        return true;
    }
}