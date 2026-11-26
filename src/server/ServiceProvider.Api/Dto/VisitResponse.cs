using ServiceProvider.Application.Jobs;

namespace ServiceProvider.Api.Dto;

/// <summary>One Visit of a Job, in the Provider's local time, without a time zone.</summary>
/// <param name="Id">The Visit id.</param>
/// <param name="Date">The day, e.g. <c>2026-11-25</c>.</param>
/// <param name="StartTime">The local start time, e.g. <c>14:30:00</c>.</param>
/// <param name="EndTime">The local end time; earlier than the start time when the Visit ends the next day.</param>
/// <param name="Purpose">What the Visit is for, trimmed.</param>
public sealed record VisitResponse(Guid Id, DateOnly Date, TimeOnly StartTime, TimeOnly EndTime, string Purpose)
{
    public static VisitResponse From(VisitDetails visit)
    {
        ArgumentNullException.ThrowIfNull(visit);

        return new VisitResponse(visit.Id, visit.Date, visit.StartTime, visit.EndTime, visit.Purpose);
    }
}