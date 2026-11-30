using System.Text.Json.Serialization;

namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>PUT /api/jobs/{jobId}/visits/{visitId}</c>: the whole Visit, with the rules of the add body.</summary>
/// <param name="Date">Required; a Visit that would already be over is <c>visit.date_in_past</c>, see <see cref="AddVisitRequest"/>.</param>
/// <param name="StartTime">Required.</param>
/// <param name="EndTime">Required and not equal to the start time; an earlier end means the next day.</param>
/// <param name="Purpose">Required.</param>
/// <param name="Version">Required: the <c>version</c> of the Visit as last read; an older one returns <c>409 resource.changed_elsewhere</c>. A body without it, or with it as text, is unreadable (<c>validation.failed</c> without field errors).</param>
public sealed record UpdateVisitRequest(
    DateOnly? Date,
    TimeOnly? StartTime,
    TimeOnly? EndTime,
    string? Purpose,
    [property: JsonRequired, JsonNumberHandling(JsonNumberHandling.Strict)] int Version);