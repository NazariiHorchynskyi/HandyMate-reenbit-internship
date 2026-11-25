namespace ServiceProvider.Api.Dto;

/// <summary>One Visit of a new Job, in the Provider's local time, without a time zone.</summary>
/// <param name="Date">The day, e.g. <c>2026-11-25</c>; required. A Visit that would already be over in the Provider's time zone (its day and its end have both passed) is <c>visit.date_in_past</c>, the same rule as for an added Visit, so today is fine at any time of day. A value that is not a date makes the whole body unreadable (<c>validation.failed</c> without field errors).</param>
/// <param name="StartTime">The local start time, e.g. <c>14:30:00</c>; required.</param>
/// <param name="EndTime">The local end time; required and not equal to the start time (<c>visit.end_not_after_start</c>). An end earlier than the start means the next day, e.g. <c>23:00:00</c> to <c>01:00:00</c> is one Visit of two hours.</param>
/// <param name="Purpose">What the Visit is for; required, trimmed, one line, up to 100 characters, any other characters allowed.</param>
public sealed record CreateVisitRequest(DateOnly? Date, TimeOnly? StartTime, TimeOnly? EndTime, string? Purpose);