using System.Text.Json.Serialization;

namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>POST /api/public/estimates/{token}/approve</c>: the Customer approves the Estimate.</summary>
/// <param name="Version">Required: the <c>version</c> of the Estimate the Customer's page read; another one returns <c>409 resource.changed_elsewhere</c>. A body without it, or with it as text, is unreadable (<c>validation.failed</c> without field errors).</param>
public sealed record ApproveEstimateRequest(
    [property: JsonRequired, JsonNumberHandling(JsonNumberHandling.Strict)] int Version);