using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>PUT /api/jobs/{jobId}/expenses/{expenseId}</c>: the whole Expense, with the rules of the add body.</summary>
/// <param name="Name">What the Provider paid for; trimmed, one line, up to 100 characters, see <see cref="AddExpenseRequest"/>.</param>
/// <param name="Amount">The amount paid in USD, tax included, as a JSON number: more than 0 and up to 999999.99 with up to 2 decimal places.</param>
/// <param name="Version">Required: the <c>version</c> of the Expense as last read; a different one returns <c>409 resource.changed_elsewhere</c>. A body without it, with it as text or with a negative number is <c>validation.failed</c> without field errors.</param>
/// <remarks>Name and amount are nullable on purpose: a missing value is a field error from the handler, not a generic <c>validation.failed</c> from model binding.</remarks>
public sealed record UpdateExpenseRequest(
    string? Name,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal? Amount,
    [Range(0, int.MaxValue)][property: JsonRequired, JsonNumberHandling(JsonNumberHandling.Strict)] int Version);