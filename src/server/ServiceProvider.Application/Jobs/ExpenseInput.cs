namespace ServiceProvider.Application.Jobs;

/// <summary>An Expense as the Provider typed it (Story 6.1); nullable, so a missing value is a field error.</summary>
/// <param name="Name">What the Provider paid for.</param>
/// <param name="Amount">The amount paid in USD, tax included.</param>
public sealed record ExpenseInput(string? Name, decimal? Amount);