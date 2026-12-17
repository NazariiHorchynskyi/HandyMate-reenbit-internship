namespace ServiceProvider.Domain.Providers;

/// <summary>
/// A tab of the Estimates and Invoices screen that carries a "new" dot (Story 6.7, Design Note 6.7-T1, decision B1). Stored by
/// name; the database <c>CHECK CK_ProviderTabSeen_Tab</c> allows only these names.
/// </summary>
public enum ProviderTab
{
    /// <summary>The Estimates tab: the Estimate answers.</summary>
    Estimates,

    /// <summary>The Invoices tab: the Invoice answers.</summary>
    Invoices,
}