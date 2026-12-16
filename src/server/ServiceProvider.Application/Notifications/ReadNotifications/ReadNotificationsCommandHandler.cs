#pragma warning disable CS9113 // Parameter is unread: a stub until the build task (Story 6.7, Design Note 6.7-T1).
namespace ServiceProvider.Application.Notifications.ReadNotifications;

/// <summary>
/// Reads the unread notifications of the signed-in Provider and marks exactly those read, in one transaction (Story 6.7, Design
/// Note 6.7-T1, step 5). A <c>POST</c> on purpose: a <c>GET</c> that marks rows read would be repeated by the service worker, a
/// retry interceptor or a prefetch, and each repeat would lose unseen cards. Nothing is logged: the cards carry personal data.
/// </summary>
public sealed class ReadNotificationsCommandHandler(INotificationRepository repository, TimeProvider timeProvider)
{
    /// <returns>The unread cards, newest first; empty when there are none. Those same rows are now read.</returns>
    public Task<IReadOnlyList<NotificationItem>> HandleAsync(ReadNotificationsCommand command, CancellationToken cancellationToken)
    {
        throw new NotImplementedException();
    }
}