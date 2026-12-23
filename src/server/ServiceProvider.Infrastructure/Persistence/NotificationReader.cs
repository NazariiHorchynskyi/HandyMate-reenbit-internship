using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Notifications;
using ServiceProvider.Application.Notifications.GetTabNews;
using ServiceProvider.Application.Notifications.ListNotifications;
using ServiceProvider.Domain.Notifications;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// The Notifications list, the bell and the tab dots through <see cref="AppDbContext"/> (Story 6.7, Design Note 6.7-T1, steps 4 and 6). No explicit
/// check of the current Provider here: the <see cref="AppDbContext.ProviderIsolationFilter"/> query filter adds it to the SQL,
/// so another Provider's rows are never read.
/// </summary>
internal sealed class NotificationReader(AppDbContext dbContext) : INotificationReader
{
    public async Task<IReadOnlyList<NotificationItem>> ListUnreadAsync(CancellationToken cancellationToken) =>
        await dbContext.Notifications.AsNoTracking()
            .Where(notification => notification.ReadAt == null)
            .OrderByDescending(notification => notification.OccurredAt)
            .ThenByDescending(notification => notification.Id)
            .Select(notification => new NotificationItem(
                notification.Id,
                notification.Type,
                notification.DocumentId,
                notification.DocumentNumber,
                notification.CustomerName,
                notification.JobTitle,
                notification.Total,
                notification.Comment,
                notification.OccurredAt))
            .ToListAsync(cancellationToken);

    public Task<bool> HasUnreadAsync(CancellationToken cancellationToken) =>
        dbContext.Notifications.AnyAsync(notification => notification.ReadAt == null, cancellationToken);

    public async Task<TabNews> GetTabNewsAsync(CancellationToken cancellationToken)
    {
        // At most two rows: the times the Provider last opened each tab.
        var seen = await dbContext.ProviderTabSeen.AsNoTracking()
            .Select(row => new { row.Tab, row.SeenAt })
            .ToListAsync(cancellationToken);

        var estimatesSeenAt = seen.Find(row => row.Tab == ProviderTab.Estimates)?.SeenAt;
        var invoicesSeenAt = seen.Find(row => row.Tab == ProviderTab.Invoices)?.SeenAt;

        return new TabNews(
            await HasNewsAsync(ProviderTab.Estimates, estimatesSeenAt, cancellationToken),
            await HasNewsAsync(ProviderTab.Invoices, invoicesSeenAt, cancellationToken));
    }

    // No saved time means news as soon as the tab has one notification; a saved time means only answers later than it count.
    private Task<bool> HasNewsAsync(ProviderTab tab, DateTimeOffset? seenAt, CancellationToken cancellationToken)
    {
        var types = NotificationTabs.TypesOf(tab);

        return dbContext.Notifications.AnyAsync(
            notification => types.Contains(notification.Type) && (seenAt == null || notification.OccurredAt > seenAt),
            cancellationToken);
    }
}