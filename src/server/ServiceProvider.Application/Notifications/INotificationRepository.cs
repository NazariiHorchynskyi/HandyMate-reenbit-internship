using ServiceProvider.Application.Notifications.ReadNotifications;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Application.Notifications;

/// <summary>
/// Port: the two writes of Story 6.7 (Design Note 6.7-T1, steps 5 and 7), both scoped to the signed-in Provider by the
/// isolation filter. Implemented in Infrastructure.
/// </summary>
public interface INotificationRepository
{
    /// <summary>
    /// Sets <paramref name="readAt"/> on every notification of the current Provider with no read time, then returns the rows it
    /// set, newest first (by <c>OccurredAt</c>, then the id), in the same transaction (decision C1). Marking first makes two
    /// requests at the same moment take different rows. No limit and no count; a row that is already read keeps its time and
    /// is never returned again.
    /// </summary>
    Task<IReadOnlyList<NotificationItem>> ReadUnreadAsync(DateTimeOffset readAt, CancellationToken cancellationToken);

    /// <summary>
    /// Writes <paramref name="seenAt"/> as the "opened now" time of one tab of <paramref name="providerId"/>, replacing the one
    /// saved before. Touches no notification: the list and the dots never affect each other.
    /// </summary>
    Task MarkTabSeenAsync(Guid providerId, ProviderTab tab, DateTimeOffset seenAt, CancellationToken cancellationToken);
}