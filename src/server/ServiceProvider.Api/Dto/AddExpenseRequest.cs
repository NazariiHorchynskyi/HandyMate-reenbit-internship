using System.Text.Json.Serialization;

namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>POST /api/jobs/{jobId}/expenses</c>: a new Expense of the Job. Both fields are required.</summary>
/// <param name="Name">What the Provider paid for; trimmed, one line, up to 100 characters, any other characters allowed.</param>
/// <param name="Amount">The amount paid in USD, tax included, as a JSON number: more than 0 and up to 999999.99 with up to 2 decimal places.</param>
/// <remarks>Nullable on purpose: a missing value is a field error from the handler, not a generic <c>validation.failed</c> from model binding.</remarks>
public sealed record AddExpenseRequest(
    string? Name,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal? Amount);