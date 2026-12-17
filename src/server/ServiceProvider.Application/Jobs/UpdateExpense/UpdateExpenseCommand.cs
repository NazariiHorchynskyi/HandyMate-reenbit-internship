namespace ServiceProvider.Application.Jobs.UpdateExpense;

/// <param name="JobId">The Job the Expense belongs to; only the signed-in Provider's own Jobs are found.</param>
/// <param name="ExpenseId">The Expense to change; it must be an Expense of this Job.</param>
/// <param name="Expense">The whole Expense as typed.</param>
/// <param name="Version">The <see cref="Domain.Jobs.Expense.Version"/> the client read.</param>
public sealed record UpdateExpenseCommand(Guid JobId, Guid ExpenseId, ExpenseInput Expense, int Version);