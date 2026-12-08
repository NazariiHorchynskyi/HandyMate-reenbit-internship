// The Migrations folder is treated as generated code (.editorconfig), where nullable annotations need this directive.
#nullable enable

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence.Migrations;

/// <summary>
/// The <c>AddEstimateEventEmail</c> migration (Story 4.10, Design Note 4.10-T1, decision 3): the four email columns on
/// <c>EstimateEvents</c>, 0 and null for an event that already exists (so it is sent), and the filtered index of the poll.
/// </summary>
public sealed class AddEstimateEventEmailMigrationTests
{
    private const string Previous = "AddEstimateAnswer";
    private const string Target = "AddEstimateEventEmail";

    [Fact]
    public async Task An_event_saved_before_the_migration_is_unsent_and_Down_removes_the_columns_and_keeps_the_event()
    {
        await using var dbContext = CreateContext(await SqlServerTestDatabase.GetNewDatabaseConnectionStringAsync());
        var migrator = dbContext.GetService<IMigrator>();
        await migrator.MigrateAsync(Previous);
        var eventId = await InsertEventAsync(dbContext);

        await migrator.MigrateAsync(Target);

        var row = await dbContext.Database
            .SqlQuery<EmailRow>($"SELECT EmailAttempts, EmailDueAt, EmailSentAt, EmailFailedAt FROM EstimateEvents WHERE Id = {eventId}")
            .SingleAsync();
        Assert.Equal(new EmailRow(0, null, null, null), row);

        await migrator.MigrateAsync(Previous);

        Assert.DoesNotContain(await ColumnsAsync(dbContext), column => column.Name.StartsWith("Email", StringComparison.Ordinal));
        Assert.Equal(1, await dbContext.Database.SqlQuery<int>($"SELECT COUNT(*) AS Value FROM EstimateEvents WHERE Id = {eventId}").SingleAsync());
    }

    [Fact]
    public async Task The_email_columns_have_the_agreed_types_and_the_poll_has_its_filtered_index()
    {
        await using var dbContext = CreateContext(await SqlServerTestDatabase.GetConnectionStringAsync());

        Assert.Equal(
            [
                new ColumnRow("EmailAttempts", "int", "NO"),
                new ColumnRow("EmailDueAt", "datetimeoffset", "YES"),
                new ColumnRow("EmailFailedAt", "datetimeoffset", "YES"),
                new ColumnRow("EmailSentAt", "datetimeoffset", "YES"),
            ],
            (await ColumnsAsync(dbContext)).Where(column => column.Name.StartsWith("Email", StringComparison.Ordinal)));
        var filter = await dbContext.Database
            .SqlQuery<string>($"SELECT filter_definition AS Value FROM sys.indexes WHERE name = 'IX_EstimateEvents_EmailDue' AND object_id = OBJECT_ID('EstimateEvents')")
            .SingleAsync();
        Assert.Contains("[EmailSentAt] IS NULL", filter, StringComparison.Ordinal);
        Assert.Contains("[EmailFailedAt] IS NULL", filter, StringComparison.Ordinal);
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
            SELECT COLUMN_NAME AS Name, DATA_TYPE AS DataType, IS_NULLABLE AS IsNullable
            FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'EstimateEvents' ORDER BY COLUMN_NAME
            """)
        .ToListAsync();

    private static AppDbContext CreateContext(string connectionString) =>
        new(new DbContextOptionsBuilder<AppDbContext>().UseSqlServer(connectionString).Options, NoCurrentProvider.Instance);

    // A user, a Provider, a Customer, a Job, an Approved Estimate and its event, with plain SQL as the database was before.
    private static async Task<Guid> InsertEventAsync(AppDbContext dbContext)
    {
        var (userId, providerId, customerId, jobId, estimateId, eventId) = (Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid());
        var email = $"email.{Guid.NewGuid():N}@example.com";
        var day = new DateOnly(2026, 12, 6);
        var now = DateTimeOffset.UtcNow;
        await dbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO AspNetUsers (Id, UserName, NormalizedUserName, Email, NormalizedEmail, EmailConfirmed, PhoneNumberConfirmed, TwoFactorEnabled, LockoutEnabled, AccessFailedCount)
            VALUES ({userId}, {email}, {email.ToUpperInvariant()}, {email}, {email.ToUpperInvariant()}, 1, 0, 0, 0, 0);
            INSERT INTO Providers (Id, UserId, TimeZoneId, Version, LastEstimateNumber, CreatedAt, TrialStartedAt)
            VALUES ({providerId}, {userId}, 'America/Chicago', 0, 1, {now}, {now});
            INSERT INTO Customers (Id, ProviderId, Name, Email, CreatedAt, Version)
            VALUES ({customerId}, {providerId}, 'Test Customer', 'test.customer@example.com', {now}, 0);
            INSERT INTO Jobs (Id, ProviderId, CustomerId, Description, Status, CreatedOn, Version)
            VALUES ({jobId}, {providerId}, {customerId}, 'Fix kitchen sink', 'Active', {day}, 0);
            INSERT INTO Estimates (Id, ProviderId, JobId, Number, Status, CreatedOn, CustomerName, Version, Subtotal, Total, ApprovedOn)
            VALUES ({estimateId}, {providerId}, {jobId}, 'E-0001', 'Approved', {day}, 'Test Customer', 1, 10.00, 10.00, {day});
            INSERT INTO EstimateEvents (Id, ProviderId, EstimateId, Type, OccurredAt, [On], Comment)
            VALUES ({eventId}, {providerId}, {estimateId}, 'EstimateApproved', {now}, {day}, NULL);
            """);
        return eventId;
    }

    private sealed record EmailRow(int EmailAttempts, DateTimeOffset? EmailDueAt, DateTimeOffset? EmailSentAt, DateTimeOffset? EmailFailedAt);

    private sealed record ColumnRow(string Name, string DataType, string IsNullable);
}
