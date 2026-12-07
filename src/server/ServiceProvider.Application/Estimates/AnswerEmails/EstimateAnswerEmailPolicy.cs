namespace ServiceProvider.Application.Estimates.AnswerEmails;

/// <summary>How the emails of the Customer's answers are tried (Design Note 4.10-T1, decisions 1, 2 and 4).</summary>
public static class EstimateAnswerEmailPolicy
{
    /// <summary>Tries in all, the first one included.</summary>
    public const int MaxTries = 3;

    /// <summary>The most events claimed in one pass.</summary>
    public const int BatchSize = 20;

    /// <summary>How long a claimed event stays out of every other claim; longer than <see cref="SendTimeout"/> and the mark.</summary>
    public static readonly TimeSpan Lease = TimeSpan.FromMinutes(2);

    /// <summary>How long one send may take; within the host's 30-second shutdown, so a graceful stop finishes it.</summary>
    public static readonly TimeSpan SendTimeout = TimeSpan.FromSeconds(20);

    /// <summary>The wait after failed try <paramref name="attempt"/> (1 → 30 seconds, 2 → 2 minutes).</summary>
    public static TimeSpan WaitAfter(int attempt) => throw new NotImplementedException();
}