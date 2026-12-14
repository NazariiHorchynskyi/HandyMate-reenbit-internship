namespace ServiceProvider.Application.Jobs.AddExpense;

/// <summary>
/// Adds an Expense to a Job of the signed-in Provider (Story 6.1, Design Note 6.1-T1). The order is: validation, Job not
/// found, then the Job rule (a 21st Expense is refused); the Job's status is not checked. One save, which also raises the
/// Job's version, so a second device adding at the same time gets changed elsewhere.
/// </summary>
public sealed class AddExpenseCommandHandler(IJobRepository repository, TimeProvider timeProvider)
{
    public Task<ExpenseChangeResult> HandleAsync(AddExpenseCommand command, CancellationToken cancellationToken)
    {
        // TODO(6.1-T1): a stub until the code of 6.1-T1.
        _ = (repository, timeProvider, command, cancellationToken);
        throw new NotImplementedException();
    }
}