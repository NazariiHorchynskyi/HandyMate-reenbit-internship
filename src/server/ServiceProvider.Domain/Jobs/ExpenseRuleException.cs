namespace ServiceProvider.Domain.Jobs;

/// <summary>
/// A Job rule refused adding an Expense (Story 6.1, Design Note 6.1-T1). <see cref="Rule"/> tells the rules apart. A broken
/// Expense field is an <see cref="ArgumentException"/> instead.
/// </summary>
public sealed class ExpenseRuleException : Exception
{
    public ExpenseRuleException(ExpenseRule rule)
        : this(rule, $"The Expense change breaks the rule {rule}.")
    {
    }

    public ExpenseRuleException(ExpenseRule rule, string message)
        : base(message)
    {
        Rule = rule;
    }

    /// <summary>The rule that was broken.</summary>
    public ExpenseRule Rule { get; }
}