namespace ServiceProvider.Domain.Jobs;

/// <summary>
/// A Job rule refused adding, changing or removing a Visit (Story 3.3, Design Note 3.3-T1a, decision D1). <see cref="Rule"/>
/// tells the three rules apart. A broken Visit field or an unknown Visit id is an <see cref="ArgumentException"/> instead.
/// </summary>
public sealed class VisitRuleException : Exception
{
    public VisitRuleException(VisitRule rule)
        : this(rule, $"The Visit change breaks the rule {rule}.")
    {
    }

    public VisitRuleException(VisitRule rule, string message)
        : base(message)
    {
        Rule = rule;
    }

    /// <summary>The rule that was broken.</summary>
    public VisitRule Rule { get; }
}