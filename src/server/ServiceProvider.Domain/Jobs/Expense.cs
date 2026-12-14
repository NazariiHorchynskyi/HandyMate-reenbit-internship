namespace ServiceProvider.Domain.Jobs;

/// <summary>
/// One Expense of a <see cref="Job"/> (Story 6.1, Design Note 6.1-T1): what the Provider paid for and how much. It is owned
/// by its Job, as a <see cref="Visit"/> is: it has its own id and no Provider of its own, and it is reached and isolated
/// only through its Job. Only <see cref="Job.AddExpense"/> makes one. It has no date, Visit, receipt or category.
/// </summary>
public sealed class Expense
{
    // Used by EF Core to materialize rows; application code uses Job.AddExpense.
    private Expense()
    {
        Name = string.Empty;
    }

    public Guid Id { get; private set; }

    /// <summary>The Job the Expense belongs to; never changes.</summary>
    public Guid JobId { get; private set; }

    /// <summary>What the Provider paid for, trimmed (<see cref="JobRules.CleanText"/>), one line, up to 100 characters.</summary>
    public string Name { get; private set; }

    /// <summary>The amount paid in USD, tax included: more than 0 and up to 999,999.99, with 2 decimals.</summary>
    public decimal Amount { get; private set; }

    /// <summary>The order the Expense was added in, 0 for the first; the Job read lists the Expenses in this order.</summary>
    public int Position { get; private set; }

    /// <summary>
    /// Makes an Expense of <paramref name="jobId"/> from values <see cref="Job.AddExpense"/> has already checked.
    /// <paramref name="id"/> is a new version 7 GUID.
    /// </summary>
    internal static Expense Create(Guid id, Guid jobId, int position, string name, decimal amount) =>
        new()
        {
            Id = id,
            JobId = jobId,
            Position = position,
            Name = name,
            Amount = amount,
        };
}