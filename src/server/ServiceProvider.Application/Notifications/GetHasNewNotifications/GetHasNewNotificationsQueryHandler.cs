#pragma warning disable CS9113 // Parameter is unread: a stub until the build task (Story 6.7, Design Note 6.7-T1).
namespace ServiceProvider.Application.Notifications.GetHasNewNotifications;

/// <summary>
/// Whether the signed-in Provider has an unread notification (Story 6.7, Design Note 6.7-T1, step 4): an <c>EXISTS</c>, never a
/// count, so the bell is one cheap read.
/// </summary>
public sealed class GetHasNewNotificationsQueryHandler(INotificationReader reader)
{
    /// <returns>True while at least one notification has no read time.</returns>
    public Task<bool> HandleAsync(GetHasNewNotificationsQuery query, CancellationToken cancellationToken)
    {
        throw new NotImplementedException();
    }
}