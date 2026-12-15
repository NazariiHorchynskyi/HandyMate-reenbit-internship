namespace ServiceProvider.Application.Jobs.DeleteExpense;

/// <summary>
/// Deletes an Expense of a Job of the signed-in Provider (Story 6.2, Design Note 6.2-T1). The order is: Job or Expense not
/// found, then the save; the Job's status is not checked and the only Expense can be deleted. One save, which also raises
/// the Job's version by 1, so any other save of the Job or of that Expense after the load gets changed elsewhere.
/// </summary>
public sealed class DeleteExpenseCommandHandler(IJobRepository repository)
{
    public Task<ExpenseDeleteResult> HandleAsync(DeleteExpenseCommand command, CancellationToken cancellationToken)
    {
        _ = (repository, command, cancellationToken);
        throw new NotImplementedException();
    }
}