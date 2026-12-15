namespace ServiceProvider.Domain.Jobs;

/// <summary>
/// One Expense of a <see cref="Job"/> (Story 6.1, Design Note 6.1-T1): what the Provider paid for and how much. It is owned
/// by its Job, as a <see cref="Visit"/> is: it has its own id and no Provider of its own, and it is reached and isolated
/// only through its Job. Only <see cref="Job.AddExpense"/> makes one, and only <see cref="Job.UpdateExpense"/> changes one
/// (Story 6.2). It has no date, Visit, receipt or category.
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

    /// <summary>The edit-conflict version of this Expense: 0 for a new one, raised by 1 each time it is updated (Story 6.2).</summary>
    public int Version { get; private set; }

    /// <summary>
    /// Makes an Expense of <paramref name="jobId"/> at <see cref="Version"/> 0 from values <see cref="Job.AddExpense"/> has already checked.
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
            Version = 0,
        };

    /// <summary>
    /// Replaces the name and the amount with values <see cref="Job.UpdateExpense"/> has already checked and raises
    /// <see cref="Version"/> by 1. <see cref="Id"/>, <see cref="JobId"/> and <see cref="Position"/> do not change.
    /// </summary>
    internal void Update(string name, decimal amount)
    {
        Name = name;
        Amount = amount;
        Version++;
    }
}