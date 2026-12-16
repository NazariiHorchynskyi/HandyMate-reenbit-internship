#pragma warning disable CS9113 // Parameter is unread: a stub until the build task (Story 6.7, Design Note 6.7-T1).
namespace ServiceProvider.Application.Notifications.GetTabNews;

/// <summary>
/// The dots of the Estimates and Invoices screen of the signed-in Provider (Story 6.7, Design Note 6.7-T1, step 6). The dots are
/// counted from the notifications, filtered by type, so they always describe the same rows as the bell; reading the list changes
/// neither dot.
/// </summary>
public sealed class GetTabNewsQueryHandler(INotificationReader reader)
{
    /// <returns>Per tab, whether it has news.</returns>
    public Task<TabNews> HandleAsync(GetTabNewsQuery query, CancellationToken cancellationToken)
    {
        throw new NotImplementedException();
    }
}