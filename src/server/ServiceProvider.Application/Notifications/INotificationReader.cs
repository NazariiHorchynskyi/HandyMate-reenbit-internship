using ServiceProvider.Application.Notifications.GetTabNews;
using ServiceProvider.Application.Notifications.ListNotifications;

namespace ServiceProvider.Application.Notifications;

/// <summary>
/// Port: the reads of the Notifications list, the bell and the tab dots of the signed-in Provider (Story 6.7, Design Note 6.7-T1, steps 4 and 6).
/// Every read goes through the Provider isolation filter, so another Provider's rows are never seen. Implemented in Infrastructure.
/// </summary>
public interface INotificationReader
{
    /// <summary>Every notification with no read time, newest first (by <c>OccurredAt</c>, then the id); changes nothing (BUG-057). No limit.</summary>
    Task<IReadOnlyList<NotificationItem>> ListUnreadAsync(CancellationToken cancellationToken);

    /// <summary>True when the current Provider has at least one notification with no read time; an <c>EXISTS</c>, never a count.</summary>
    Task<bool> HasUnreadAsync(CancellationToken cancellationToken);

    /// <summary>
    /// Per tab, whether a notification of that tab's types happened later than the tab's saved "opened now" time. No saved time
    /// means news as soon as the tab has one notification.
    /// </summary>
    Task<TabNews> GetTabNewsAsync(CancellationToken cancellationToken);
}