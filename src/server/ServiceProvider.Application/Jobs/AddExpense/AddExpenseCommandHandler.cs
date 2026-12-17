using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Jobs.AddExpense;

/// <summary>
/// Adds an Expense to a Job of the signed-in Provider (Story 6.1, Design Note 6.1-T1). The order is: validation, Job not
/// found, then the Job rule (a 21st Expense is refused); the Job's status is not checked. One save, which also raises the
/// Job's version, so a second device adding at the same time gets changed elsewhere.
/// </summary>
public sealed class AddExpenseCommandHandler(IJobRepository repository, TimeProvider timeProvider)
{
    public async Task<ExpenseChangeResult> HandleAsync(AddExpenseCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // Before loading: the answer to bad input does not depend on whether the Job exists.
        var input = command.Expense;
        var errors = ExpenseValidator.Validate(input);
        if (errors.Count > 0)
        {
            return ExpenseChangeResult.Invalid(errors);
        }

        // Through the isolation filter: a missing and another Provider's Job give the same answer.
        var job = await repository.FindAsync(command.JobId, cancellationToken);
        if (job is null)
        {
            return ExpenseChangeResult.NotFound();
        }

        Expense expense;
        try
        {
            expense = job.AddExpense(input.Name!, input.Amount!.Value, timeProvider.GetUtcNow());
        }
        catch (ExpenseRuleException exception) when (exception.Rule == ExpenseRule.TooManyExpenses)
        {
            return ExpenseChangeResult.Invalid([new JobError(ExpenseErrorCodes.TooMany, ExpenseValidator.ExpensesField)]);
        }

        // Another save of the Job (an add on another device) after the load is caught by the database.
        return await repository.SaveChangesAsync(cancellationToken)
            ? ExpenseChangeResult.Saved(ExpenseDetails.From(expense))
            : ExpenseChangeResult.ChangedElsewhere();
    }
}