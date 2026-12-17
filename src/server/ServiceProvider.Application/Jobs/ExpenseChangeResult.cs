namespace ServiceProvider.Application.Jobs;

/// <summary>
/// Outcome of adding an Expense (Story 6.1, Design Note 6.1-T1) or editing one (Story 6.2, Design Note 6.2-T1): the saved Expense, errors, not found, or changed elsewhere.
/// Expected outcomes, not exceptions; the API maps each one to a response.
/// </summary>
public sealed class ExpenseChangeResult
{
    private ExpenseChangeResult(ExpenseChangeStatus status, ExpenseDetails? expense, IReadOnlyList<JobError> errors)
    {
        Status = status;
        Expense = expense;
        Errors = errors;
    }

    public ExpenseChangeStatus Status { get; }

    /// <summary>The saved Expense; set only when <see cref="Status"/> is <see cref="ExpenseChangeStatus.Saved"/>.</summary>
    public ExpenseDetails? Expense { get; }

    /// <summary>Every error; set only when <see cref="Status"/> is <see cref="ExpenseChangeStatus.Invalid"/>.</summary>
    public IReadOnlyList<JobError> Errors { get; }

    public static ExpenseChangeResult Saved(ExpenseDetails expense) => new(ExpenseChangeStatus.Saved, expense, []);

    public static ExpenseChangeResult Invalid(IReadOnlyList<JobError> errors) => new(ExpenseChangeStatus.Invalid, null, errors);

    public static ExpenseChangeResult NotFound() => new(ExpenseChangeStatus.NotFound, null, []);

    public static ExpenseChangeResult ChangedElsewhere() => new(ExpenseChangeStatus.ChangedElsewhere, null, []);
}