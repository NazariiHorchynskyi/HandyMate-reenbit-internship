namespace ServiceProvider.Domain.Jobs;

/// <summary>
/// A Job rule refused a status change (Story 3.5, Design Note 3.5-T1a, decision B1). <see cref="Rule"/> tells the rules
/// apart. A value that is not a real date is an <see cref="ArgumentException"/> instead.
/// </summary>
public sealed class JobStatusRuleException : Exception
{
    public JobStatusRuleException(JobStatusRule rule)
        : this(rule, $"The Job status change breaks the rule {rule}.")
    {
    }

    public JobStatusRuleException(JobStatusRule rule, string message)
        : base(message)
    {
        Rule = rule;
    }

    /// <summary>The rule that was broken.</summary>
    public JobStatusRule Rule { get; }
}