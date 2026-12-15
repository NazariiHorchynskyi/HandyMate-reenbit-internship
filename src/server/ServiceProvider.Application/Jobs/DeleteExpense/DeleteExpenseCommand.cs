namespace ServiceProvider.Application.Jobs.DeleteExpense;

/// <param name="JobId">The Job the Expense belongs to; only the signed-in Provider's own Jobs are found.</param>
/// <param name="ExpenseId">The Expense to delete; it must be an Expense of this Job.</param>
/// <param name="Version">The <see cref="Domain.Jobs.Expense.Version"/> the client read; a different one means the Expense was edited since, and nothing is deleted.</param>
public sealed record DeleteExpenseCommand(Guid JobId, Guid ExpenseId, int Version);