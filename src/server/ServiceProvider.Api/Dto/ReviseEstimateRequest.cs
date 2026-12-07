using System.Text.Json.Serialization;

namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>POST /api/estimates/{id}/revise</c>: the full list of Line items of a Not approved Estimate; it replaces the old ones and the Estimate becomes a Draft again.</summary>
/// <param name="Items">1 to 20 Line items, in the order to show them; the same rules as a new Estimate.</param>
/// <param name="Version">Required: the <c>version</c> of the Estimate as last read; one that is not the Estimate's returns <c>409 resource.changed_elsewhere</c>. A body without it, or with it as text, is unreadable (<c>validation.failed</c> without field errors).</param>
/// <remarks>Items are nullable on purpose: a missing value is a field error from the handler, not a generic <c>validation.failed</c> from model binding.</remarks>
public sealed record ReviseEstimateRequest(
    IReadOnlyList<CreateEstimateItemRequest?>? Items,
    [property: JsonRequired, JsonNumberHandling(JsonNumberHandling.Strict)] int Version);