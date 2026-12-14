namespace ServiceProvider.Application.Jobs;

/// <summary>One Expense of a Job (Story 6.1), as the add answer and the Job read return it.</summary>
/// <param name="Id">The Expense id.</param>
/// <param name="Name">What the Provider paid for, trimmed.</param>
/// <param name="Amount">The amount paid in USD.</param>
public sealed record ExpenseDetails(Guid Id, string Name, decimal Amount);