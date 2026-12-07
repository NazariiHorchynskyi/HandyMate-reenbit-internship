namespace ServiceProvider.Infrastructure.Email;

/// <summary>Settings of <see cref="EstimateAnswerEmailWorker"/>, bound from the <c>EstimateAnswerEmail</c> section (Design Note 4.10-T1, decision 1).</summary>
public sealed class EstimateAnswerEmailOptions
{
    public const string SectionName = "EstimateAnswerEmail";

    /// <summary>Off only in tests that share a database with other hosts. Default: on.</summary>
    public bool Enabled { get; set; } = true;

    /// <summary>The time between two passes. Default: 10 seconds.</summary>
    public TimeSpan PollInterval { get; set; } = TimeSpan.FromSeconds(10);
}