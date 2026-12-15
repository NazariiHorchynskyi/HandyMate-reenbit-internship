using System.Text.Json.Serialization;

using ServiceProvider.Application.Jobs;

namespace ServiceProvider.Api.Dto;

/// <summary>
/// One Expense of a Job, as <c>POST /api/jobs/{jobId}/expenses</c>, <c>PUT /api/jobs/{jobId}/expenses/{expenseId}</c> and
/// <c>GET /api/jobs/{id}</c> return it.
/// </summary>
/// <param name="Id">The Expense id.</param>
/// <param name="Name">What the Provider paid for, trimmed.</param>
/// <param name="Amount">The amount paid in USD.</param>
/// <param name="Version">The Expense's edit-conflict version: 0 for a new Expense; send it back with <c>PUT</c>.</param>
public sealed record ExpenseResponse(
    Guid Id,
    string Name,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal Amount,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] int Version)
{
    public static ExpenseResponse From(ExpenseDetails expense)
    {
        ArgumentNullException.ThrowIfNull(expense);

        return new ExpenseResponse(expense.Id, expense.Name, expense.Amount, expense.Version);
    }
}