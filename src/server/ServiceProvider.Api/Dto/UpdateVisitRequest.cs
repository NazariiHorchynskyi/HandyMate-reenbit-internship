using System.Text.Json.Serialization;

namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>PUT /api/jobs/{jobId}/visits/{visitId}</c>: the whole Visit, with the rules of the add body.</summary>
/// <param name="Date">Required, today or later; see <see cref="AddVisitRequest"/>.</param>
/// <param name="StartTime">Required.</param>
/// <param name="EndTime">Required and later than the start time.</param>
/// <param name="Purpose">Required.</param>
/// <param name="Version">The <c>version</c> of the Visit as last read; an older one returns <c>409 resource.changed_elsewhere</c>.</param>
public sealed record UpdateVisitRequest(
    DateOnly? Date,
    TimeOnly? StartTime,
    TimeOnly? EndTime,
    string? Purpose,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] int Version);