namespace ServiceProvider.Application.Jobs.ListVisitsOnDate;

/// <summary>
/// One Visit of the Provider around a day (Design Note 3.3-T4): only what the overlap warning needs, no Purpose and no
/// Customer.
/// </summary>
/// <param name="VisitId">The Visit id.</param>
/// <param name="JobId">The Job the Visit belongs to.</param>
/// <param name="Date">The day of the Visit, in the Provider's time zone.</param>
/// <param name="StartTime">The local start time.</param>
/// <param name="EndTime">The local end time; earlier than the start time when the Visit ends the next day.</param>
public sealed record DayVisit(Guid VisitId, Guid JobId, DateOnly Date, TimeOnly StartTime, TimeOnly EndTime);