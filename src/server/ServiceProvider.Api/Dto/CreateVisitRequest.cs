namespace ServiceProvider.Api.Dto;

/// <summary>One Visit of a new Job, in the Provider's local time, without a time zone.</summary>
/// <param name="Date">The day, e.g. <c>2026-11-25</c>; required. A value that is not a date makes the whole body unreadable (<c>validation.failed</c> without field errors).</param>
/// <param name="StartTime">The local start time, e.g. <c>14:30:00</c>; required.</param>
/// <param name="EndTime">The local end time; required and later than the start time.</param>
/// <param name="Purpose">What the Visit is for; required, trimmed, one line, up to 100 characters, any other characters allowed.</param>
public sealed record CreateVisitRequest(DateOnly? Date, TimeOnly? StartTime, TimeOnly? EndTime, string? Purpose);