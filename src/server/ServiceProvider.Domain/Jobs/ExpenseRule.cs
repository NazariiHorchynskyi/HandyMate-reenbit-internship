namespace ServiceProvider.Domain.Jobs;

/// <summary>
/// The Job rules that adding an Expense can break (Story 6.1, Design Note 6.1-T1). The Application handler turns each one
/// into an error code. The Job's status is not one of them: an Expense can be added to an Active, a Completed and a
/// Canceled Job.
/// </summary>
public enum ExpenseRule
{
    /// <summary>The Job already has <see cref="ExpenseRules.MaxExpenses"/> Expenses.</summary>
    TooManyExpenses,
}