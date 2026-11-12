using Microsoft.EntityFrameworkCore;

using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>The test database the container database tests use (<see cref="SqlServerTestDatabase"/>).</summary>
public sealed class SqlServerTestDatabaseTests
{
    [Fact]
    public async Task Database_has_every_migration_of_the_assembly_applied()
    {
        var connectionString = await SqlServerTestDatabase.GetConnectionStringAsync();
        var options = new DbContextOptionsBuilder<AppDbContext>().UseSqlServer(connectionString).Options;
        await using var dbContext = new AppDbContext(options, NoCurrentProvider.Instance);

        var applied = await dbContext.Database.GetAppliedMigrationsAsync();

        Assert.NotEmpty(dbContext.Database.GetMigrations());
        Assert.Equal(dbContext.Database.GetMigrations(), applied);
    }

    [Fact]
    public async Task All_migrations_apply_to_an_empty_database_and_none_is_pending()
    {
        var connectionString = await SqlServerTestDatabase.GetNewDatabaseConnectionStringAsync();
        var options = new DbContextOptionsBuilder<AppDbContext>().UseSqlServer(connectionString).Options;
        await using var dbContext = new AppDbContext(options, NoCurrentProvider.Instance);
        Assert.False(await dbContext.Database.CanConnectAsync());

        await dbContext.Database.MigrateAsync();

        Assert.Empty(await dbContext.Database.GetPendingMigrationsAsync());
        Assert.Equal(dbContext.Database.GetMigrations(), await dbContext.Database.GetAppliedMigrationsAsync());
        // The model has no change that is missing a migration.
        Assert.False(dbContext.Database.HasPendingModelChanges());
    }

    [Fact]
    public async Task Parallel_calls_share_one_container()
    {
        // Each container gets its own host port, so a missing start-once cache shows as different strings;
        // a duplicated start whose result is discarded is not detected.
        var connectionStrings = await Task.WhenAll(
            Enumerable.Range(0, 8).Select(_ => Task.Run(SqlServerTestDatabase.GetConnectionStringAsync)));

        Assert.Single(connectionStrings.Distinct(StringComparer.Ordinal));
    }
}