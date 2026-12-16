using System.Text.Json.Serialization;

namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>POST /api/invoices/{id}/paid-in-cash</c>: the Provider records a payment in cash or by check.</summary>
/// <param name="Version">Required: the <c>version</c> of the Invoice the Provider's screen read; another one returns <c>409 resource.changed_elsewhere</c>. A body without it, or with it as text, is unreadable (<c>validation.failed</c> without field errors).</param>
public sealed record PayInvoiceInCashRequest(
    [property: JsonRequired, JsonNumberHandling(JsonNumberHandling.Strict)] int Version);