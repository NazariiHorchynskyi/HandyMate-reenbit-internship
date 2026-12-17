using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Application.Notifications.MarkTabSeen;

/// <summary>The Provider opened one tab of the Estimates and Invoices screen (Story 6.7, Design Note 6.7-T1, step 7).</summary>
/// <param name="Tab">The tab that was opened.</param>
public sealed record MarkTabSeenCommand(ProviderTab Tab);