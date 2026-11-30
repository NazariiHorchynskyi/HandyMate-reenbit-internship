using System.Text;

using ServiceProvider.Application.Home.GetHome;

namespace ServiceProvider.Api.Dto;

// The summaries stay on one line on purpose: a line break reaches openapi.json as \r\n on Windows and \n on Linux.
/// <summary>The Home screen answer (Story 3.8): the Provider's local date, the business name, whether any Job exists and the upcoming Visits, in an object so later fields do not break the contract.</summary>
/// <param name="Today">Today in the Provider's time zone, e.g. <c>2026-11-30</c>: the day the window starts on.</param>
/// <param name="BusinessName">The Company profile's business name; null until the Provider sets one.</param>
/// <param name="HasJobs">True when the Provider has a Job in any status.</param>
/// <param name="Visits">The Visits of Active Jobs from today to the day after tomorrow that are not over, by date, start time, the order entered and id; empty when none.</param>
public sealed record HomeResponse(DateOnly Today, string? BusinessName, bool HasJobs, IReadOnlyList<HomeVisitResponse> Visits)
{
    public static HomeResponse From(HomeData data)
    {
        ArgumentNullException.ThrowIfNull(data);

        return new HomeResponse(data.Today, data.BusinessName, data.HasJobs, [.. data.Visits.Select(HomeVisitResponse.From)]);
    }

    // ToString() shows today and the counts only: the business name is personal data, and an accidental log must not carry it.
    private bool PrintMembers(StringBuilder builder)
    {
        builder.Append("Today = ").Append(Today.ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture)).Append(", HasJobs = ").Append(HasJobs).Append(", Visits = ").Append(Visits.Count);
        return true;
    }
}

/// <summary>One upcoming Visit of the Home screen, in the Provider's local time, without a time zone.</summary>
/// <param name="VisitId">The Visit id.</param>
/// <param name="JobId">The Job id: a tap opens the Job.</param>
/// <param name="Date">The day, e.g. <c>2026-11-30</c>; may be yesterday for a Visit still running past midnight.</param>
/// <param name="StartTime">The local start time, e.g. <c>08:00:00</c>.</param>
/// <param name="EndTime">The local end time; earlier than the start time when the Visit ends the next day.</param>
/// <param name="Purpose">What the Visit is for, trimmed.</param>
/// <param name="CustomerName">The Customer's name.</param>
/// <param name="Address">The Job's own address; null when none.</param>
/// <param name="JobDescription">The Job description.</param>
public sealed record HomeVisitResponse(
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
    public static HomeVisitResponse From(HomeVisit visit)
    {
        ArgumentNullException.ThrowIfNull(visit);

        return new HomeVisitResponse(
            visit.VisitId,
            visit.JobId,
            visit.Date,
            visit.StartTime,
            visit.EndTime,
            visit.Purpose,
            visit.CustomerName,
            visit.Address,
            visit.JobDescription);
    }

    // ToString() shows the Visit id only: the rest is personal data, and an accidental log must not carry it.
    private bool PrintMembers(StringBuilder builder)
    {
        builder.Append("VisitId = ").Append(VisitId);
        return true;
    }
}