namespace ServiceProvider.Domain.Estimates;

/// <summary>
/// An Estimate rule refused an edit or a delete (Story 4.4, Design Note 4.4-T1). <see cref="Rule"/> tells the rules apart. A
/// value that breaks a field rule is an <see cref="ArgumentException"/> instead.
/// </summary>
public sealed class EstimateRuleException : Exception
{
    public EstimateRuleException(EstimateRule rule)
        : this(rule, $"The Estimate change breaks the rule {rule}.")
    {
    }

    public EstimateRuleException(EstimateRule rule, string message)
        : base(message)
    {
        Rule = rule;
    }

    /// <summary>The rule that was broken.</summary>
    public EstimateRule Rule { get; }
}