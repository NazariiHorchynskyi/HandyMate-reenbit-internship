namespace ServiceProvider.Domain.Jobs;

/// <summary>
/// One Visit of a <see cref="Job"/> (Story 3.1, Design Note 3.1-T1a/T1b, decisions A2 and B2): a day, a local time window
/// and a purpose. It has its own id, so 3.3 can edit and delete one Visit, and no Provider of its own: it is reached and
/// isolated only through its Job. Only <see cref="Job.Create"/> and <see cref="Job.AddVisit"/> make one.
/// </summary>
public sealed class Visit
{
    // Used by EF Core to materialize rows; application code uses Job.Create.
    private Visit()
    {
        Purpose = string.Empty;
    }

    public Guid Id { get; private set; }

    /// <summary>The Job the Visit belongs to; never changes.</summary>
    public Guid JobId { get; private set; }

    /// <summary>The day of the Visit, in the Provider's time zone.</summary>
    public DateOnly Date { get; private set; }

    /// <summary>The local start time.</summary>
    public TimeOnly StartTime { get; private set; }

    /// <summary>The local end time, later than <see cref="StartTime"/>.</summary>
    public TimeOnly EndTime { get; private set; }

    /// <summary>What the Visit is for, trimmed (<see cref="JobRules.CleanText"/>), one line, up to 100 characters.</summary>
    public string Purpose { get; private set; }

    /// <summary>The edit-conflict version of this Visit: 0 for a new one, raised by 1 each time it is updated (Story 3.3).</summary>
    public int Version { get; private set; }
}