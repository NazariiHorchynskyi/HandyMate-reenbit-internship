namespace ServiceProvider.Application.Jobs.DeleteExpense;

/// <param name="JobId">The Job the Expense belongs to; only the signed-in Provider's own Jobs are found.</param>
/// <param name="ExpenseId">The Expense to delete; it must be an Expense of this Job. No version: the Expense's own version and the Job's guard the save.</param>
public sealed record DeleteExpenseCommand(Guid JobId, Guid ExpenseId);