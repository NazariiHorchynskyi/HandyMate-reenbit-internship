using System.Text;

namespace ServiceProvider.Application.Home.GetHome;

/// <summary>One upcoming Visit as a card of the Home screen shows it (Story 3.8, Design Note 3.8-T1).</summary>
/// <param name="VisitId">The Visit id.</param>
/// <param name="JobId">The Job id: a tap opens the Job.</param>
/// <param name="Date">The day of the Visit; may be yesterday for a Visit still running past midnight.</param>
/// <param name="StartTime">The local start time.</param>
/// <param name="EndTime">The local end time; earlier than the start time when the Visit ends the next day.</param>
/// <param name="Purpose">What the Visit is for.</param>
/// <param name="CustomerName">The Customer's name.</param>
/// <param name="Address">The Job's own address; null when none.</param>
/// <param name="JobDescription">The Job description.</param>
public sealed record HomeVisit(
    Guid VisitId,
    Guid JobId,
    DateOnly Date,
    TimeOnly StartTime,
    TimeOnly EndTime,
    string Purpose,
    string CustomerName,
    string? Address,
    string JobDescription)
{
    // ToString() shows the Visit id only: the rest is personal data, and an accidental log must not carry it.
    private bool PrintMembers(StringBuilder builder)
    {
        builder.Append("VisitId = ").Append(VisitId);
        return true;
    }
}