using ServiceProvider.Application.Jobs.ListVisitsOnDate;

namespace ServiceProvider.Api.Dto;

// The summary stays on one line on purpose: a line break reaches openapi.json as \r\n on Windows and \n on Linux.
/// <summary>One Visit of the signed-in Provider around the picked day, in the Provider's local time, without a time zone (Story 3.3, the overlap warning).</summary>
/// <param name="VisitId">The Visit id.</param>
/// <param name="JobId">The Job the Visit belongs to.</param>
/// <param name="Date">The day of the Visit, e.g. <c>2026-11-25</c>: the picked day, the day before or the next day.</param>
/// <param name="StartTime">The local start time, e.g. <c>14:30:00</c>.</param>
/// <param name="EndTime">The local end time; earlier than the start time when the Visit ends the next day.</param>
public sealed record DayVisitResponse(Guid VisitId, Guid JobId, DateOnly Date, TimeOnly StartTime, TimeOnly EndTime)
{
    public static DayVisitResponse From(DayVisit visit)
    {
        ArgumentNullException.ThrowIfNull(visit);

        return new DayVisitResponse(visit.VisitId, visit.JobId, visit.Date, visit.StartTime, visit.EndTime);
    }
}