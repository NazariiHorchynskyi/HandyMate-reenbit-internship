namespace ServiceProvider.Application.Jobs;

/// <summary>
/// Outcome of deleting an Expense (Story 6.2, Design Note 6.2-T1): deleted, not found, or changed elsewhere. Expected
/// outcomes, not exceptions; the API maps each one to a response.
/// </summary>
public sealed class ExpenseDeleteResult
{
    private ExpenseDeleteResult(ExpenseDeleteStatus status)
    {
        Status = status;
    }

    public ExpenseDeleteStatus Status { get; }

    public static ExpenseDeleteResult Deleted() => new(ExpenseDeleteStatus.Deleted);

    public static ExpenseDeleteResult NotFound() => new(ExpenseDeleteStatus.NotFound);

    public static ExpenseDeleteResult ChangedElsewhere() => new(ExpenseDeleteStatus.ChangedElsewhere);
}