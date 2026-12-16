#pragma warning disable CS9113 // Parameter is unread: a stub until the build task (Story 6.7, Design Note 6.7-T1).
using ServiceProvider.Application.Notifications;
using ServiceProvider.Application.Notifications.GetTabNews;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// The bell and the tab dots through <see cref="AppDbContext"/> (Story 6.7, Design Note 6.7-T1, steps 4 and 6). No explicit
/// check of the current Provider here: the <see cref="AppDbContext.ProviderIsolationFilter"/> query filter adds it to the SQL,
/// so another Provider's rows are never read.
/// </summary>
internal sealed class NotificationReader(AppDbContext dbContext) : INotificationReader
{
    public Task<bool> HasUnreadAsync(CancellationToken cancellationToken) => throw new NotImplementedException();

    public Task<TabNews> GetTabNewsAsync(CancellationToken cancellationToken) => throw new NotImplementedException();
}