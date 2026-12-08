// The Migrations folder is treated as generated code (.editorconfig), where nullable annotations need this directive.
#nullable enable

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence.Migrations;

/// <summary>
/// The <c>AddEstimateAnswer</c> migration (Story 4.8, Design Note 4.8-T1, decision 7): <c>ApprovedOn</c>, <c>NotApprovedOn</c>
/// (<c>date</c>) and <c>CustomerComment</c> (<c>nvarchar(1000)</c>) on the Estimates table, null for an Estimate that already
/// exists, and the append-only <c>EstimateEvents</c> table.
/// </summary>
public sealed class AddEstimateAnswerMigrationTests
{
    private const string Previous = "AddEstimateLink";
    private const string Target = "AddEstimateAnswer";

    [Fact]
    public async Task An_Estimate_saved_before_the_migration_has_no_answer_and_Down_removes_it_all_and_keeps_the_Estimate()
    {
        await using var dbContext = CreateContext(await SqlServerTestDatabase.GetNewDatabaseConnectionStringAsync());
        var migrator = dbContext.GetService<IMigrator>();
        await migrator.MigrateAsync(Previous);
        var estimateId = await InsertEstimateAsync(dbContext);

        await migrator.MigrateAsync(Target);

        var row = await dbContext.Database
            .SqlQuery<AnswerRow>($"SELECT ApprovedOn, NotApprovedOn, CustomerComment FROM Estimates WHERE Id = {estimateId}")
            .SingleAsync();
        Assert.Equal(new AnswerRow(null, null, null), row);

        await migrator.MigrateAsync(Previous);

        Assert.Empty(await ColumnsAsync(dbContext));
        Assert.Equal(0, await dbContext.Database.SqlQuery<int>($"SELECT COUNT(*) AS Value FROM sys.tables WHERE name = 'EstimateEvents'").SingleAsync());
        Assert.Equal(1, await dbContext.Database.SqlQuery<int>($"SELECT COUNT(*) AS Value FROM Estimates WHERE Id = {estimateId}").SingleAsync());
    }

    [Fact]
    public async Task The_answer_columns_and_the_events_table_have_the_agreed_types()
    {
        await using var dbContext = CreateContext(await SqlServerTestDatabase.GetConnectionStringAsync());

        Assert.Equal(
            [
                new ColumnRow("Estimates", "ApprovedOn", "date", "YES", null),
                new ColumnRow("Estimates", "CustomerComment", "nvarchar", "YES", 1000),
                new ColumnRow("Estimates", "NotApprovedOn", "date", "YES", null),
                new ColumnRow("EstimateEvents", "Comment", "nvarchar", "YES", 1000),
                new ColumnRow("EstimateEvents", "EstimateId", "uniqueidentifier", "NO", null),
                new ColumnRow("EstimateEvents", "Id", "uniqueidentifier", "NO", null),
                new ColumnRow("EstimateEvents", "OccurredAt", "datetimeoffset", "NO", null),
                new ColumnRow("EstimateEvents", "On", "date", "NO", null),
                new ColumnRow("EstimateEvents", "ProviderId", "uniqueidentifier", "NO", null),
                new ColumnRow("EstimateEvents", "Type", "nvarchar", "NO", 40),
            ],
            await ColumnsAsync(dbContext));
    }

    [Fact]
    public async Task The_events_table_allows_only_the_two_types_and_its_rows_go_with_their_Estimate()
    {
        await using var dbContext = CreateContext(await SqlServerTestDatabase.GetConnectionStringAsync());

        var check = await dbContext.Database
            .SqlQuery<string>($"SELECT definition AS Value FROM sys.check_constraints WHERE name = 'CK_EstimateEvents_Type'")
            .SingleAsync();
        var deleteAction = await dbContext.Database
            .SqlQuery<string>($"""
                SELECT delete_referential_action_desc AS Value FROM sys.foreign_keys
                WHERE parent_object_id = OBJECT_ID('EstimateEvents') AND referenced_object_id = OBJECT_ID('Estimates')
                """)
            .SingleAsync();

        Assert.Contains("EstimateApproved", check, StringComparison.Ordinal);
        Assert.Contains("EstimateNotApproved", check, StringComparison.Ordinal);
        Assert.Equal("CASCADE", deleteAction);
    }

    [Fact]
    public async Task The_model_has_no_pending_changes_after_the_migration()
    {
        await using var dbContext = CreateContext(await SqlServerTestDatabase.GetConnectionStringAsync());

        Assert.Contains(Target, (await dbContext.Database.GetAppliedMigrationsAsync()).Select(id => id[15..]));
        Assert.False(dbContext.Database.HasPendingModelChanges());
    }

    private static Task<List<ColumnRow>> ColumnsAsync(AppDbContext dbContext) => dbContext.Database
        .SqlQuery<ColumnRow>($"""
            SELECT TABLE_NAME AS [Table], COLUMN_NAME AS Name, DATA_TYPE AS DataType, IS_NULLABLE AS IsNullable,
                   CAST(CHARACTER_MAXIMUM_LENGTH AS int) AS MaxLength
            FROM INFORMATION_SCHEMA.COLUMNS
            -- The Email* columns of EstimateEvents come with AddEstimateEventEmail (4.10-T1) and are checked by its own test.
            WHERE (TABLE_NAME = 'EstimateEvents' AND COLUMN_NAME NOT LIKE 'Email%')
               OR (TABLE_NAME = 'Estimates' AND COLUMN_NAME IN ('ApprovedOn', 'NotApprovedOn', 'CustomerComment'))
            ORDER BY CASE TABLE_NAME WHEN 'Estimates' THEN 0 ELSE 1 END, COLUMN_NAME
            """)
        .ToListAsync();

    private static AppDbContext CreateContext(string connectionString) =>
        new(new DbContextOptionsBuilder<AppDbContext>().UseSqlServer(connectionString).Options, NoCurrentProvider.Instance);

    // A user, a Provider, a Customer, a Job and a Draft Estimate, with plain SQL as the database was before.
    private static async Task<Guid> InsertEstimateAsync(AppDbContext dbContext)
    {
        var (userId, providerId, customerId, jobId, estimateId) = (Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid());
        var email = $"answer.{Guid.NewGuid():N}@example.com";
        var created = new DateOnly(2026, 12, 6);
        var now = DateTimeOffset.UtcNow;
        await dbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO AspNetUsers (Id, UserName, NormalizedUserName, Email, NormalizedEmail, EmailConfirmed, PhoneNumberConfirmed, TwoFactorEnabled, LockoutEnabled, AccessFailedCount)
            VALUES ({userId}, {email}, {email.ToUpperInvariant()}, {email}, {email.ToUpperInvariant()}, 1, 0, 0, 0, 0);
            INSERT INTO Providers (Id, UserId, TimeZoneId, Version, LastEstimateNumber, CreatedAt, TrialStartedAt)
            VALUES ({providerId}, {userId}, 'America/Chicago', 0, 1, {now}, {now});
            INSERT INTO Customers (Id, ProviderId, Name, Email, CreatedAt, Version)
            VALUES ({customerId}, {providerId}, 'Test Customer', 'test.customer@example.com', {now}, 0);
            INSERT INTO Jobs (Id, ProviderId, CustomerId, Description, Status, CreatedOn, Version)
            VALUES ({jobId}, {providerId}, {customerId}, 'Fix kitchen sink', 'Active', {created}, 0);
            INSERT INTO Estimates (Id, ProviderId, JobId, Number, Status, CreatedOn, CustomerName, Version, Subtotal, Total)
            VALUES ({estimateId}, {providerId}, {jobId}, 'E-0001', 'Draft', {created}, 'Test Customer', 0, 10.00, 10.00);
            """);
        return estimateId;
    }

    private sealed record AnswerRow(DateOnly? ApprovedOn, DateOnly? NotApprovedOn, string? CustomerComment);

    private sealed record ColumnRow(string Table, string Name, string DataType, string IsNullable, int? MaxLength);
}
