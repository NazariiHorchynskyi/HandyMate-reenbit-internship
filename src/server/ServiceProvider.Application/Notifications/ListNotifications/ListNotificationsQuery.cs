namespace ServiceProvider.Application.Notifications.ListNotifications;

/// <summary>
/// The unread notifications of the signed-in Provider (Story 6.7). Changes nothing (BUG-057): the client marks the cards read once they
/// are on the screen (<c>MarkNotificationsReadCommand</c>). No parameters: the list is never paged or capped.
/// </summary>
public sealed record ListNotificationsQuery;