namespace ServiceProvider.Application.Jobs.UpdateExpense;

/// <summary>
/// Replaces the name and the amount of an Expense of a Job of the signed-in Provider (Story 6.2, Design Note 6.2-T1). The
/// order is: validation, Job or Expense not found, then an older version of the Expense; the Job's status is not checked.
/// One save, which raises the Expense's version and the Job's version by 1, so any other save of the Job or of that
/// Expense after the load gets changed elsewhere.
/// </summary>
public sealed class UpdateExpenseCommandHandler(IJobRepository repository)
{
    public Task<ExpenseChangeResult> HandleAsync(UpdateExpenseCommand command, CancellationToken cancellationToken)
    {
        _ = (repository, command, cancellationToken);
        throw new NotImplementedException();
    }
}