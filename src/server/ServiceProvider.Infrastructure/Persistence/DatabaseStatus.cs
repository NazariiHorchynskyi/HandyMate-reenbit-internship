using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Status;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>Reads the database state through EF Core, so it does not depend on the database provider.</summary>
internal sealed class DatabaseStatus(AppDbContext db) : IDatabaseStatus
{
    public async Task<DateTimeOffset?> GetLastMigrationTimestampAsync(CancellationToken cancellationToken) =>
        MigrationTimestamp.Parse((await db.Database.GetAppliedMigrationsAsync(cancellationToken)).LastOrDefault());
}