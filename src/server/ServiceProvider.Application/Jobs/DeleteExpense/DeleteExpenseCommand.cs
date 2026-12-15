namespace ServiceProvider.Application.Jobs.DeleteExpense;

/// <param name="JobId">The Job the Expense belongs to; only the signed-in Provider's own Jobs are found.</param>
/// <param name="ExpenseId">The Expense to delete; it must be an Expense of this Job. No version: an Expense edited on another device can still be deleted; the Expense's and the Job's versions only catch a save that gets in between the load and this one.</param>
public sealed record DeleteExpenseCommand(Guid JobId, Guid ExpenseId);