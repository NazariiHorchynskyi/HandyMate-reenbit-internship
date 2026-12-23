using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Notifications;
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
    // How long a request waits for another one of the same Provider to finish.
    private const int LockTimeoutMs = 10_000;

    public async Task MarkReadAsync(IReadOnlyList<Guid> ids, DateTimeOffset readAt, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(ids);

        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);

        // Two requests of the same Provider at the same moment run one after the other: their UPDATEs take the row and its entry in
        // the filtered unread index in a different order and could deadlock. The lock is the Provider's own, so other Providers
        // never wait, and it is released with the transaction. A lock not granted in time is an error, as any other.
        var resource = $"notifications:{((IProviderIsolatedContext)dbContext).CurrentProviderId}";
        await dbContext.Database.ExecuteSqlAsync($"""
            DECLARE @result int;
            EXEC @result = sp_getapplock @Resource = {resource}, @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = {LockTimeoutMs};
            IF @result < 0 THROW 50000, 'The notifications lock was not granted.', 1;
            """, cancellationToken);

        // EF.Parameter sends all the ids as one JSON parameter (OPENJSON), so a long list never meets SQL Server's limit of 2,100.
        await dbContext.Notifications
            .Where(notification => notification.ReadAt == null && EF.Parameter(ids).Contains(notification.Id))
            .ExecuteUpdateAsync(setters => setters.SetProperty(notification => notification.ReadAt, readAt), cancellationToken);

        await transaction.CommitAsync(cancellationToken);
    }

    public async Task MarkTabSeenAsync(Guid providerId, ProviderTab tab, DateTimeOffset seenAt, CancellationToken cancellationToken)
    {
        // The row usually exists: one statement through the filter, which never touches another Provider's row.
        var updated = await dbContext.ProviderTabSeen
            .Where(row => row.ProviderId == providerId && row.Tab == tab)
            .ExecuteUpdateAsync(setters => setters.SetProperty(row => row.SeenAt, seenAt), cancellationToken);
        if (updated > 0)
        {
            return;
        }

        var inserted = ProviderTabSeen.For(providerId, tab, seenAt);
        try
        {
            // The first time this Provider opens the tab. The save guard checks the ProviderId written.
            dbContext.ProviderTabSeen.Add(inserted);
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException exception) when (SaveFailure.DuplicateIndexOf(exception) is not null)
        {
            // Another request of the same Provider inserted the row in between (the key refused the second INSERT): forget only
            // the row that failed and write the time over the row that won, so the tab is seen either way. Any other database
            // error is not this race and goes on up.
            dbContext.Entry(inserted).State = EntityState.Detached;
            await dbContext.ProviderTabSeen
                .Where(row => row.ProviderId == providerId && row.Tab == tab)
                .ExecuteUpdateAsync(setters => setters.SetProperty(row => row.SeenAt, seenAt), cancellationToken);
        }
    }
}