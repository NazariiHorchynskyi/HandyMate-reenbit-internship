namespace ServiceProvider.Infrastructure.Email;

/// <summary>Settings of <see cref="AnswerEmailWorker"/>, bound from the <c>AnswerEmail</c> section (Design Notes 4.10-T1 and 5.10/5.11-T1; it was <c>EstimateAnswerEmail</c> before the Invoice emails).</summary>
public sealed class AnswerEmailOptions
{
    public const string SectionName = "AnswerEmail";

    /// <summary>Off only in tests that share a database with other hosts. Default: on.</summary>
    public bool Enabled { get; set; } = true;

    /// <summary>The time between two passes. Default: 10 seconds.</summary>
    public TimeSpan PollInterval { get; set; } = TimeSpan.FromSeconds(10);
}