using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Jobs;

/// <summary>One Expense of a Job (Story 6.1), as the add and edit answers and the Job read return it.</summary>
/// <param name="Id">The Expense id.</param>
/// <param name="Name">What the Provider paid for, trimmed.</param>
/// <param name="Amount">The amount paid in USD.</param>
/// <param name="Version">The Expense's edit-conflict version (Story 6.2): 0 for a new Expense, raised by 1 on each edit.</param>
public sealed record ExpenseDetails(Guid Id, string Name, decimal Amount, int Version)
{
    /// <summary>The Expense as it is now in the Domain, e.g. right after it was added or edited.</summary>
    internal static ExpenseDetails From(Expense expense) => new(expense.Id, expense.Name, expense.Amount, expense.Version);
}