namespace ServiceProvider.Application.AnswerEmails;

/// <summary>How the emails of the Customer's answers, to an Estimate or an Invoice, are tried (Design Notes 4.10-T1 and 5.10/5.11-T1).</summary>
public static class AnswerEmailPolicy
{
    /// <summary>Tries in all, the first one included.</summary>
    public const int MaxTries = 3;

    /// <summary>
    /// The most events claimed in one pass. The events of a claim are sent one by one, each up to <see cref="SendTimeout"/>, so
    /// the whole batch must fit in the <see cref="Lease"/> (5 × 20 s = 100 s &lt; 2 min); a larger batch could outlast the lease
    /// and let another worker claim and send the same event again.
    /// </summary>
    public const int BatchSize = 5;

    /// <summary>How long a claimed event stays out of every other claim; longer than <see cref="SendTimeout"/> and the mark.</summary>
    public static readonly TimeSpan Lease = TimeSpan.FromMinutes(2);

    /// <summary>
    /// How long one send may take; it fits the host's 30-second shutdown. The mark after it normally fits too; if a slow database
    /// makes the host stop first, the event is sent again after its lease (the duplicate window of Design Note 4.10-T1, decision 2).
    /// </summary>
    public static readonly TimeSpan SendTimeout = TimeSpan.FromSeconds(20);

    /// <summary>The wait after failed try <paramref name="attempt"/> (1 → 30 seconds, 2 and later → 2 minutes).</summary>
    public static TimeSpan WaitAfter(int attempt) => attempt switch
    {
        < 1 => throw new ArgumentOutOfRangeException(nameof(attempt), attempt, "Tries are counted from 1."),
        1 => TimeSpan.FromSeconds(30),
        _ => TimeSpan.FromMinutes(2),
    };
}