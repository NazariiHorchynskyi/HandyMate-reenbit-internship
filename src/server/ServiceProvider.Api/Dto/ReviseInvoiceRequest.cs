using System.Text.Json.Serialization;

namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>POST /api/invoices/{id}/revise</c>: the full list of Line items of a Rejected Invoice; it replaces the old ones and makes the Invoice Pending again.</summary>
/// <param name="Items">1 to 20 Line items, in the order to show them; the same rules as a new Invoice.</param>
/// <param name="Version">Required: the <c>version</c> of the Invoice as last read; another one returns <c>409 resource.changed_elsewhere</c>. A body without it, or with it as text, is unreadable (<c>validation.failed</c> without field errors).</param>
/// <remarks>Items are nullable on purpose: a missing value is a field error from the handler, not a generic <c>validation.failed</c> from model binding.</remarks>
public sealed record ReviseInvoiceRequest(
    IReadOnlyList<LineItemRequest?>? Items,
    [property: JsonRequired, JsonNumberHandling(JsonNumberHandling.Strict)] int Version);