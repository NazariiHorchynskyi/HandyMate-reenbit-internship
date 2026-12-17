using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Domain.Notifications;

/// <summary>
/// Which <see cref="NotificationType"/> belongs to which tab of the Estimates and Invoices screen (Story 6.7, Design Note
/// 6.7-T1, decision 5): the dots are counted from the same rows as the bell, filtered by type. A new type that is added to
/// neither list fails the test that pins the known types (risk 8).
/// </summary>
public static class NotificationTabs
{
    private static readonly NotificationType[] EstimateTypes =
        [NotificationType.EstimateApproved, NotificationType.EstimateRejected];

    private static readonly NotificationType[] InvoiceTypes =
        [NotificationType.InvoicePaid, NotificationType.InvoiceRejected];

    /// <summary>The types whose notifications light the dot of <paramref name="tab"/>.</summary>
    /// <exception cref="ArgumentOutOfRangeException"><paramref name="tab"/> is not a known tab.</exception>
    public static IReadOnlyList<NotificationType> TypesOf(ProviderTab tab) => tab switch
    {
        ProviderTab.Estimates => EstimateTypes,
        ProviderTab.Invoices => InvoiceTypes,
        _ => throw new ArgumentOutOfRangeException(nameof(tab), tab, "Unknown tab."),
    };
}