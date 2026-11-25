namespace ServiceProvider.Domain.Jobs;

/// <summary>
/// One Visit of a <see cref="Job"/> (Story 3.1, Design Note 3.1-T1a/T1b, decisions A2 and B2): a day, a local time window
/// and a purpose. It has its own id, so 3.3 can edit and delete one Visit, and no Provider of its own: it is reached and
/// isolated only through its Job. Only <see cref="Job.Create"/> and <see cref="Job.AddVisit"/> make one, and only
/// <see cref="Job.UpdateVisit"/> changes one.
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

    /// <summary>
    /// The local end time, never equal to <see cref="StartTime"/>. An end earlier than the start means the next day
    /// (Design Note 3.1-T1b, decision F): 11:00 PM to 1:00 AM is one Visit of two hours, still on <see cref="Date"/>.
    /// </summary>
    public TimeOnly EndTime { get; private set; }

    /// <summary>What the Visit is for, trimmed (<see cref="JobRules.CleanText"/>), one line, up to 100 characters.</summary>
    public string Purpose { get; private set; }

    /// <summary>
    /// The order the Visit was entered in, 0 for the first. Two Visits on the same date at the same start time are read
    /// in this order; it is not part of any answer.
    /// </summary>
    public int Position { get; private set; }

    /// <summary>The edit-conflict version of this Visit: 0 for a new one, raised by 1 each time it is updated (Story 3.3).</summary>
    public int Version { get; private set; }

    /// <summary>
    /// Makes a Visit of <paramref name="jobId"/> at <see cref="Version"/> 0 from values <see cref="Job.Create"/> or
    /// <see cref="Job.AddVisit"/> has already checked. <paramref name="id"/> is a new version 7 GUID.
    /// </summary>
    internal static Visit Create(
        Guid id, Guid jobId, int position, DateOnly date, TimeOnly startTime, TimeOnly endTime, string purpose) =>
        new()
        {
            Id = id,
            Position = position,
            JobId = jobId,
            Date = date,
            StartTime = startTime,
            EndTime = endTime,
            Purpose = purpose,
            Version = 0,
        };

    /// <summary>
    /// Replaces every field with values <see cref="Job.UpdateVisit"/> has already checked and raises <see cref="Version"/>
    /// by 1. <see cref="Id"/>, <see cref="JobId"/> and <see cref="Position"/> do not change.
    /// </summary>
    internal void Update(DateOnly date, TimeOnly startTime, TimeOnly endTime, string purpose)
    {
        Date = date;
        StartTime = startTime;
        EndTime = endTime;
        Purpose = purpose;
        Version++;
    }
}