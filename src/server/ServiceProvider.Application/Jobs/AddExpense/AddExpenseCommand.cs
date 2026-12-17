namespace ServiceProvider.Application.Jobs.AddExpense;

/// <param name="JobId">The Job to add the Expense to; only the signed-in Provider's own Jobs are found.</param>
/// <param name="Expense">The new Expense as typed.</param>
public sealed record AddExpenseCommand(Guid JobId, ExpenseInput Expense);