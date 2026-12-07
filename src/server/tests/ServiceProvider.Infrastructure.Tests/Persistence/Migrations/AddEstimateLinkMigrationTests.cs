// The Migrations folder is treated as generated code (.editorconfig), where nullable annotations need this directive.
#nullable enable

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence.Migrations;

/// <summary>
/// The <c>AddEstimateLink</c> migration (Story 4.6, Design Note 4.6-T1, section 4): <c>LinkToken</c> (<c>varchar(22)</c>,
/// case-sensitive, unique when set) and <c>LinkExpiresAt</c> on the Estimates table, both null for an Estimate that already
/// exists. The backfill test migrates a database of its own to the migration before this one and adds an Estimate with plain SQL.
/// </summary>
public sealed class AddEstimateLinkMigrationTests
{
    private const string Previous = "AddEstimateTaxAndTotals";
    private const string Target = "AddEstimateLink";

    [Fact]
    public async Task An_Estimate_saved_before_the_migration_has_no_link()
    {
        await using var dbContext = CreateContext(await SqlServerTestDatabase.GetNewDatabaseConnectionStringAsync());
        var migrator = dbContext.GetService<IMigrator>();
        await migrator.MigrateAsync(Previous);
        var estimateId = await InsertEstimateAsync(dbContext);

        await migrator.MigrateAsync(Target);

        var row = await dbContext.Database
            .SqlQuery<LinkRow>($"SELECT LinkToken, LinkExpiresAt FROM Estimates WHERE Id = {estimateId}")
            .SingleAsync();
        Assert.Equal(new LinkRow(null, null), row);
    }

    [Fact]
    public async Task Down_removes_the_two_columns_and_the_index_and_keeps_the_Estimates()
    {
        await using var dbContext = CreateContext(await SqlServerTestDatabase.GetNewDatabaseConnectionStringAsync());
        var migrator = dbContext.GetService<IMigrator>();
        await migrator.MigrateAsync(Target);
        var estimateId = await InsertEstimateAsync(dbContext);
        await dbContext.Database.ExecuteSqlAsync(
            $"UPDATE Estimates SET LinkToken = 'AAAAAAAAAAAAAAAAAAAAAA', LinkExpiresAt = SYSDATETIMEOFFSET() WHERE Id = {estimateId}");

        await migrator.MigrateAsync(Previous);

        var columns = await dbContext.Database
            .SqlQuery<string>($"""
                SELECT COLUMN_NAME AS Value FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_NAME = 'Estimates' AND COLUMN_NAME IN ('LinkToken', 'LinkExpiresAt')
                """)
            .ToListAsync();
        Assert.Empty(columns);
        Assert.Equal(0, await dbContext.Database.SqlQuery<int>($"SELECT COUNT(*) AS Value FROM sys.indexes WHERE name = 'IX_Estimates_LinkToken'").SingleAsync());
        Assert.Equal(1, await dbContext.Database.SqlQuery<int>($"SELECT COUNT(*) AS Value FROM Estimates WHERE Id = {estimateId}").SingleAsync());
    }

    [Fact]
    public async Task The_two_columns_have_the_right_types_and_the_token_is_case_sensitive()
    {
        await using var dbContext = CreateContext(await SqlServerTestDatabase.GetConnectionStringAsync());

        var columns = await dbContext.Database
            .SqlQuery<ColumnRow>($"""
                SELECT COLUMN_NAME AS Name, DATA_TYPE AS DataType, IS_NULLABLE AS IsNullable,
                       CAST(CHARACTER_MAXIMUM_LENGTH AS int) AS MaxLength, COLLATION_NAME AS Collation
                FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_NAME = 'Estimates' AND COLUMN_NAME IN ('LinkToken', 'LinkExpiresAt')
                ORDER BY COLUMN_NAME
                """)
            .ToListAsync();

        Assert.Equal(
            [
                new ColumnRow("LinkExpiresAt", "datetimeoffset", "YES", null, null),
                new ColumnRow("LinkToken", "varchar", "YES", 22, "Latin1_General_BIN2"),
            ],
            columns);
    }

    [Fact]
    public async Task The_token_index_is_unique_and_only_for_Estimates_with_a_token()
    {
        await using var dbContext = CreateContext(await SqlServerTestDatabase.GetConnectionStringAsync());

        var index = await dbContext.Database
            .SqlQuery<IndexRow>($"""
                SELECT is_unique AS IsUnique, has_filter AS HasFilter, filter_definition AS FilterDefinition
                FROM sys.indexes WHERE name = 'IX_Estimates_LinkToken' AND object_id = OBJECT_ID('Estimates')
                """)
            .SingleAsync();

        Assert.True(index.IsUnique);
        Assert.True(index.HasFilter);
        Assert.Equal("([LinkToken] IS NOT NULL)", index.FilterDefinition);
    }

    [Fact]
    public async Task The_model_has_no_pending_changes_after_the_migration()
    {
        await using var dbContext = CreateContext(await SqlServerTestDatabase.GetConnectionStringAsync());

        Assert.Contains(Target, (await dbContext.Database.GetAppliedMigrationsAsync()).Select(id => id[15..]));
        Assert.False(dbContext.Database.HasPendingModelChanges());
    }

    private static AppDbContext CreateContext(string connectionString) =>
        new(new DbContextOptionsBuilder<AppDbContext>().UseSqlServer(connectionString).Options, NoCurrentProvider.Instance);

    // A user, a Provider, a Customer, a Job and a Draft Estimate, with plain SQL as the database was before.
    private static async Task<Guid> InsertEstimateAsync(AppDbContext dbContext)
    {
        var (userId, providerId, customerId, jobId, estimateId) = (Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid());
        var email = $"link.{Guid.NewGuid():N}@example.com";
        var created = new DateOnly(2026, 12, 4);
        var now = DateTimeOffset.UtcNow;
        await dbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO AspNetUsers (Id, UserName, NormalizedUserName, Email, NormalizedEmail, EmailConfirmed, PasswordHash, SecurityStamp, ConcurrencyStamp,
                                     PhoneNumberConfirmed, TwoFactorEnabled, LockoutEnabled, AccessFailedCount)
            VALUES ({userId}, {email}, {email.ToUpperInvariant()}, {email}, {email.ToUpperInvariant()}, 1, NULL, NULL, NULL, 0, 0, 0, 0)
            """);
        await dbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO Providers (Id, UserId, TimeZoneId, Version, LastEstimateNumber, CreatedAt, TrialStartedAt)
            VALUES ({providerId}, {userId}, 'America/Chicago', 0, 1, {now}, {now})
            """);
        await dbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO Customers (Id, ProviderId, Name, Email, CreatedAt, Version)
            VALUES ({customerId}, {providerId}, 'Test Customer', 'test.customer@example.com', {now}, 0)
            """);
        await dbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO Jobs (Id, ProviderId, CustomerId, Description, Status, CreatedOn, Version)
            VALUES ({jobId}, {providerId}, {customerId}, 'Fix kitchen sink', 'Active', {created}, 0)
            """);
        await dbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO Estimates (Id, ProviderId, JobId, Number, Status, CreatedOn, CustomerName, Version, Subtotal, Total)
            VALUES ({estimateId}, {providerId}, {jobId}, 'E-0001', 'Draft', {created}, 'Test Customer', 0, 10.00, 10.00)
            """);
        return estimateId;
    }

    private sealed record LinkRow(string? LinkToken, DateTimeOffset? LinkExpiresAt);

    private sealed record ColumnRow(string Name, string DataType, string IsNullable, int? MaxLength, string? Collation);

    private sealed record IndexRow(bool IsUnique, bool HasFilter, string? FilterDefinition);
}
