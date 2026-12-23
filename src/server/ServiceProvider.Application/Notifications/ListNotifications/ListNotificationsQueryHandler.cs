namespace ServiceProvider.Application.Notifications.ListNotifications;

/// <summary>Reads the unread notifications of the signed-in Provider (Story 6.7, BUG-057). Nothing is logged: the cards carry personal data.</summary>
public sealed class ListNotificationsQueryHandler(INotificationReader reader)
{
    /// <returns>The unread cards, newest first; empty when there are none. They stay unread.</returns>
    public Task<IReadOnlyList<NotificationItem>> HandleAsync(ListNotificationsQuery query, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(query);

        return reader.ListUnreadAsync(cancellationToken);
    }
}