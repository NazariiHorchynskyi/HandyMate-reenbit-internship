namespace ServiceProvider.Domain.Jobs;

/// <summary>
/// A Job rule refused an edit or a delete (Story 3.6, Design Note 3.6-T1, decision A2). <see cref="Rule"/> tells the rules
/// apart. A value that breaks a field rule is an <see cref="ArgumentException"/> instead.
/// </summary>
public sealed class JobRuleException : Exception
{
    public JobRuleException(JobRule rule)
        : this(rule, $"The Job change breaks the rule {rule}.")
    {
    }

    public JobRuleException(JobRule rule, string message)
        : base(message)
    {
        Rule = rule;
    }

    /// <summary>The rule that was broken.</summary>
    public JobRule Rule { get; }
}