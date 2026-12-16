using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Domain.Notifications;

/// <summary>
/// Which <see cref="NotificationType"/> belongs to which tab of the Estimates and Invoices screen (Story 6.7, Design Note
/// 6.7-T1, decision 5): the dots are counted from the same rows as the bell, filtered by type. A new type that is added to
/// neither list fails the test that pins the known types (risk 8).
/// </summary>
public static class NotificationTabs
{
    /// <summary>The types whose notifications light the dot of <paramref name="tab"/>.</summary>
    /// <exception cref="ArgumentOutOfRangeException"><paramref name="tab"/> is not a known tab.</exception>
    public static IReadOnlyList<NotificationType> TypesOf(ProviderTab tab) => throw new NotImplementedException();
}