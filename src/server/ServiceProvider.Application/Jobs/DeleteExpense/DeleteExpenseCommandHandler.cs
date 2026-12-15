namespace ServiceProvider.Application.Jobs.DeleteExpense;

/// <summary>
/// Deletes an Expense of a Job of the signed-in Provider (Story 6.2, Design Note 6.2-T1). The order is: Job or Expense not
/// found, then a different version of the Expense (changed elsewhere: it was edited since the client read it), then the save;
/// the Job's status is not checked and the only Expense can be deleted. One save, which also raises the Job's version by 1,
/// so any other save of the Job or of that Expense after the load gets changed elsewhere. Only the Job's Expenses are loaded.
/// </summary>
public sealed class DeleteExpenseCommandHandler(IJobRepository repository)
{
    public async Task<ExpenseDeleteResult> HandleAsync(DeleteExpenseCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // Through the isolation filter; an Expense id that is not among the Job's Expenses is another Job's or already deleted.
        var job = await repository.FindWithExpensesAsync(command.JobId, cancellationToken);
        var expense = job?.Expenses.FirstOrDefault(each => each.Id == command.ExpenseId);
        if (job is null || expense is null)
        {
            return ExpenseDeleteResult.NotFound();
        }

        if (expense.Version != command.Version)
        {
            return ExpenseDeleteResult.ChangedElsewhere();
        }

        job.RemoveExpense(command.ExpenseId);

        // The DELETE checks the Expense's version and the UPDATE the Job's: another save of either after the load is caught
        // by the database.
        return await repository.SaveChangesAsync(cancellationToken)
            ? ExpenseDeleteResult.Deleted()
            : ExpenseDeleteResult.ChangedElsewhere();
    }
}