namespace ServiceProvider.Domain.Invoices;

/// <summary>An Invoice rule refused a change (Story 5.3, Design Note 5.3-T1). <see cref="Rule"/> tells the rules apart.</summary>
public sealed class InvoiceRuleException : Exception
{
    public InvoiceRuleException(InvoiceRule rule)
        : this(rule, $"The Invoice change breaks the rule {rule}.")
    {
    }

    public InvoiceRuleException(InvoiceRule rule, string message)
        : base(message)
    {
        Rule = rule;
    }

    /// <summary>The rule that was broken.</summary>
    public InvoiceRule Rule { get; }
}