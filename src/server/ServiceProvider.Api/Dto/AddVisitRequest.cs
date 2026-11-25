namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>POST /api/jobs/{jobId}/visits</c>: one new Visit, in the Provider's local time, without a time zone. All four fields are required.</summary>
/// <param name="Date">The day, e.g. <c>2026-11-25</c>; required, today or later. A value that is not a date makes the whole body unreadable (<c>validation.failed</c> without field errors).</param>
/// <param name="StartTime">The local start time, e.g. <c>14:30:00</c>; required.</param>
/// <param name="EndTime">The local end time; required and later than the start time.</param>
/// <param name="Purpose">What the Visit is for; required, trimmed, one line, up to 100 characters, any other characters allowed.</param>
/// <remarks>Nullable on purpose: a missing value is a field error from the handler, not a generic <c>validation.failed</c> from model binding.</remarks>
public sealed record AddVisitRequest(DateOnly? Date, TimeOnly? StartTime, TimeOnly? EndTime, string? Purpose);