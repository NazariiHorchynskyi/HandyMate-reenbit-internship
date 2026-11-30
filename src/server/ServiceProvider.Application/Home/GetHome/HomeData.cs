namespace ServiceProvider.Application.Home.GetHome;

/// <summary>The Home screen answer (Story 3.8, Design Note 3.8-T1).</summary>
/// <param name="Today">Today in the Provider's time zone: the day the window starts on.</param>
/// <param name="BusinessName">The Company profile's business name; null until the Provider sets one.</param>
/// <param name="HasJobs">True when the Provider has a Job in any status.</param>
/// <param name="Visits">The Visits of Active Jobs from today to the day after tomorrow that are not over, by date, start time, the order entered and id; empty when none.</param>
public sealed record HomeData(DateOnly Today, string? BusinessName, bool HasJobs, IReadOnlyList<HomeVisit> Visits)
{
    // ToString() shows today and the counts only: the business name is personal data, and an accidental log must not carry it.
    private bool PrintMembers(System.Text.StringBuilder builder)
    {
        builder.Append("Today = ").Append(Today.ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture)).Append(", HasJobs = ").Append(HasJobs).Append(", Visits = ").Append(Visits.Count);
        return true;
    }
}