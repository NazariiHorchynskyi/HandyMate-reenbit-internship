using System.Text.Json.Serialization;

namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>POST /api/public/invoices/{token}/reject</c>: the Customer rejects the Invoice with a comment.</summary>
/// <param name="Version">Required: the <c>version</c> of the Invoice the Customer's page read; another one returns <c>409 resource.changed_elsewhere</c>. A body without it, or with it as text, is unreadable (<c>validation.failed</c> without field errors).</param>
/// <param name="Comment">What to change, as typed: required, up to 1,000 characters after trimming, line breaks allowed; stored trimmed, as plain text. Missing or blank is <c>invoice.comment_required</c> and too long <c>invoice.comment_too_long</c>, on <c>comment</c>.</param>
/// <remarks>The comment is nullable on purpose: a missing value is a field error from the handler, not a generic <c>validation.failed</c> from model binding.</remarks>
public sealed record RejectInvoiceRequest(
    [property: JsonRequired, JsonNumberHandling(JsonNumberHandling.Strict)] int Version,
    string? Comment);