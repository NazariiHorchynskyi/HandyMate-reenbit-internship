#pragma warning disable CS9113 // Parameter is unread: a stub until the build task (Story 6.7, Design Note 6.7-T1).
using ServiceProvider.Application.Notifications;
using ServiceProvider.Application.Notifications.ReadNotifications;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// The two writes of Story 6.7 through <see cref="AppDbContext"/> (Design Note 6.7-T1, steps 5 and 7). No explicit check of the
/// current Provider here: the <see cref="AppDbContext.ProviderIsolationFilter"/> query filter adds it to every statement, and
/// the save guard checks the row written. <c>ExecuteUpdate</c> bypasses the save guard, so it only ever runs through the filter
/// and never sets <c>ProviderId</c>.
/// </summary>
internal sealed class NotificationRepository(AppDbContext dbContext) : INotificationRepository
{
    public Task<IReadOnlyList<NotificationItem>> ReadUnreadAsync(DateTimeOffset readAt, CancellationToken cancellationToken) =>
        throw new NotImplementedException();

    public Task MarkTabSeenAsync(Guid providerId, ProviderTab tab, DateTimeOffset seenAt, CancellationToken cancellationToken) =>
        throw new NotImplementedException();
}