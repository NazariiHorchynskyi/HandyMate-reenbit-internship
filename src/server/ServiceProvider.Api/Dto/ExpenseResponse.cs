using System.Text.Json.Serialization;

using ServiceProvider.Application.Jobs;

namespace ServiceProvider.Api.Dto;

/// <summary>One Expense of a Job, as <c>POST /api/jobs/{jobId}/expenses</c> and <c>GET /api/jobs/{id}</c> return it.</summary>
/// <param name="Id">The Expense id.</param>
/// <param name="Name">What the Provider paid for, trimmed.</param>
/// <param name="Amount">The amount paid in USD.</param>
public sealed record ExpenseResponse(
    Guid Id,
    string Name,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal Amount)
{
    public static ExpenseResponse From(ExpenseDetails expense)
    {
        ArgumentNullException.ThrowIfNull(expense);

        return new ExpenseResponse(expense.Id, expense.Name, expense.Amount);
    }
}