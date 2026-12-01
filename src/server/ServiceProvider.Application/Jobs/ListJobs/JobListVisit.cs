using System.Diagnostics.CodeAnalysis;
using System.Text;

namespace ServiceProvider.Application.Jobs.ListJobs;

/// <summary>A Visit as a row of the Jobs list shows it (Design Note 3.7-T1): no id and no version.</summary>
/// <param name="Date">The day of the Visit.</param>
/// <param name="StartTime">The local start time.</param>
/// <param name="EndTime">The local end time; earlier than the start time when the Visit ends the next day.</param>
/// <param name="Purpose">What the Visit is for.</param>
public sealed record JobListVisit(DateOnly Date, TimeOnly StartTime, TimeOnly EndTime, string Purpose)
{
    // ToString() shows nothing: the Visit has no id, and the purpose may carry personal data.
    [SuppressMessage("Performance", "CA1822:Mark members as static", Justification = "A record's PrintMembers must be an instance method.")]
    private bool PrintMembers(StringBuilder builder) => false;
}