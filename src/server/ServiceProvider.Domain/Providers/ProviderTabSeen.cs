namespace ServiceProvider.Domain.Providers;

/// <summary>
/// When the Provider last opened one tab of the Estimates and Invoices screen (Story 6.7, Design Note 6.7-T1, decision B1): a
/// row per Provider and <see cref="ProviderTab"/>, keyed by both. Deliberately not two columns on <see cref="Provider"/>:
/// opening a tab is not a profile edit and must not raise <see cref="Provider.Version"/>, the token that guards profile saves.
/// </summary>
public sealed class ProviderTabSeen : IProviderOwned
{
    // Used by EF Core to materialize rows; the Application uses For.
    private ProviderTabSeen()
    {
    }

    /// <summary>The Provider who opened the tab; part of the key.</summary>
    public Guid ProviderId { get; private set; }

    /// <summary>The tab that was opened; part of the key.</summary>
    public ProviderTab Tab { get; private set; }

    /// <summary>When the Provider last opened it, with a zero offset: a notification later than this is news.</summary>
    public DateTimeOffset SeenAt { get; private set; }

    /// <summary>The first "opened now" of one tab of one Provider.</summary>
    public static ProviderTabSeen For(Guid providerId, ProviderTab tab, DateTimeOffset seenAt) => new()
    {
        ProviderId = providerId,
        Tab = tab,
        SeenAt = seenAt,
    };
}