using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Application.Notifications;

/// <summary>
/// Port: the two writes of Story 6.7 (Design Note 6.7-T1, steps 5 and 7), both scoped to the signed-in Provider by the
/// isolation filter. Implemented in Infrastructure.
/// </summary>
public interface INotificationRepository
{
    /// <summary>
    /// Sets <paramref name="readAt"/> on the current Provider's unread notifications among <paramref name="ids"/> (BUG-057). An
    /// unknown, another Provider's or repeated id is skipped, and a row that is already read keeps its time. Any number of ids.
    /// </summary>
    Task MarkReadAsync(IReadOnlyList<Guid> ids, DateTimeOffset readAt, CancellationToken cancellationToken);

    /// <summary>
    /// Writes <paramref name="seenAt"/> as the "opened now" time of one tab of <paramref name="providerId"/>, replacing the one
    /// saved before. Touches no notification: the list and the dots never affect each other.
    /// </summary>
    Task MarkTabSeenAsync(Guid providerId, ProviderTab tab, DateTimeOffset seenAt, CancellationToken cancellationToken);
}