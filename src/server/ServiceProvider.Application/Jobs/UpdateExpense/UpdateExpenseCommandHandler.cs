namespace ServiceProvider.Application.Jobs.UpdateExpense;

/// <summary>
/// Replaces the name and the amount of an Expense of a Job of the signed-in Provider (Story 6.2, Design Note 6.2-T1). The
/// order is: validation, Job or Expense not found, then a different version of the Expense; the Job's status is not checked.
/// One save, which raises the Expense's version and the Job's version by 1, so any other save of the Job or of that
/// Expense after the load gets changed elsewhere.
/// </summary>
public sealed class UpdateExpenseCommandHandler(IJobRepository repository)
{
    public async Task<ExpenseChangeResult> HandleAsync(UpdateExpenseCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // Before loading: the answer to bad input does not depend on whether the Job or the Expense exists.
        var input = command.Expense;
        var errors = ExpenseValidator.Validate(input);
        if (errors.Count > 0)
        {
            return ExpenseChangeResult.Invalid(errors);
        }

        // Through the isolation filter; an Expense id that is not among the Job's Expenses is another Job's or deleted.
        var job = await repository.FindAsync(command.JobId, cancellationToken);
        var expense = job?.Expenses.FirstOrDefault(each => each.Id == command.ExpenseId);
        if (job is null || expense is null)
        {
            return ExpenseChangeResult.NotFound();
        }

        // Only the Expense's own version tells whether the client's copy is stale (decision B); the Job's version only
        // guards the save below.
        if (expense.Version != command.Version)
        {
            return ExpenseChangeResult.ChangedElsewhere();
        }

        job.UpdateExpense(expense.Id, input.Name!, input.Amount!.Value);

        // Another save of the Job or of this Expense after the load is caught by the database.
        return await repository.SaveChangesAsync(cancellationToken)
            ? ExpenseChangeResult.Saved(ExpenseDetails.From(expense))
            : ExpenseChangeResult.ChangedElsewhere();
    }
}