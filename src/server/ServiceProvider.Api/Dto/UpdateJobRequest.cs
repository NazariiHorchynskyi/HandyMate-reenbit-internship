using System.Text.Json.Serialization;

namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>PUT /api/jobs/{id}</c>: the two fields of the Job card a Provider can edit.</summary>
/// <param name="Description">Required: one line, up to 100 characters after trimming.</param>
/// <param name="Address">Optional: up to 250 characters, the Customer address rules; empty or missing means none.</param>
/// <param name="Version">Required: the <c>version</c> of the Job as last read; an older one returns <c>409 resource.changed_elsewhere</c>. A body without it, or with it as text, is unreadable (<c>validation.failed</c> without field errors).</param>
public sealed record UpdateJobRequest(
    string? Description,
    string? Address,
    [property: JsonRequired, JsonNumberHandling(JsonNumberHandling.Strict)] int Version);