using System.Text.Json.Serialization;

namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>POST /api/jobs/{id}/move-to-active</c>.</summary>
/// <param name="Version">Required: the <c>version</c> of the Job as last read; an older one returns <c>409 resource.changed_elsewhere</c>. A body without it, or with it as text, is unreadable (<c>validation.failed</c> without field errors).</param>
public sealed record MoveToActiveRequest(
    [property: JsonRequired, JsonNumberHandling(JsonNumberHandling.Strict)] int Version);