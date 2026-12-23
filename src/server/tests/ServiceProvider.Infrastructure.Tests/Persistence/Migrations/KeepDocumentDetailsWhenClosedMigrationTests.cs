// The Migrations folder is treated as generated code (.editorconfig), where nullable annotations need this directive.
#nullable enable

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence.Migrations;

/// <summary>
/// The <c>KeepDocumentDetailsWhenClosed</c> migration (BUG-054) on rows of every status: a closed document gets the Job's title and
/// keeps its other details, an open one loses its copies, and <c>Down</c> fills the open ones from the Job and the Customer again.
/// </summary>
public sealed class KeepDocumentDetailsWhenClosedMigrationTests
{
    private const string Previous = "AddNotifications";
    private const string Target = "KeepDocumentDetailsWhenClosed";

    private static readonly string[] Open = ["Draft", "NotApproved", "Pending", "Rejected"];
    private static readonly string[] All = [.. Open, "Approved", "Canceled", "Paid"];

    [Fact]
    public async Task Up_keeps_the_details_of_closed_rows_and_clears_open_ones_and_Down_fills_them_again()
    {
        await using var dbContext = CreateContext(await SqlServerTestDatabase.GetNewDatabaseConnectionStringAsync());
        var migrator = dbContext.GetService<IMigrator>();
        await migrator.MigrateAsync(Previous);
        await InsertAsync(dbContext);

        await migrator.MigrateAsync(Target);

        foreach (var table in new[] { "Estimates", "Invoices" })
        {
            var rows = await RowsAsync(dbContext, table, withTitle: true);
            Assert.Equal(4, rows.Count);
            Assert.All(rows, row => Assert.Equal(
                Open.Contains(row.Status)
                    ? new Row(row.Status, null, null, null, null)
                    : new Row(row.Status, "Current title", "Old Name", "5550000000", "Old address"),
                row));
        }

        await migrator.MigrateAsync(Previous);

        foreach (var table in new[] { "Estimates", "Invoices" })
        {
            var rows = await RowsAsync(dbContext, table, withTitle: false);
            Assert.Equal(4, rows.Count);
            Assert.All(rows, row => Assert.Equal(
                Open.Contains(row.Status)
                    ? new Row(row.Status, null, "Current Name", "5551111111", "Current address")
                    : new Row(row.Status, null, "Old Name", "5550000000", "Old address"),
                row));
            Assert.Equal("NO", await NullableAsync(dbContext, table));
        }

        // Up once more, as a deployment after a rollback.
        await migrator.MigrateAsync(Target);
        Assert.All(
            await RowsAsync(dbContext, "Estimates", withTitle: true),
            row => Assert.Equal(Open.Contains(row.Status), row.CustomerName is null));
    }

    [Fact]
    public async Task The_model_has_no_pending_changes_after_the_migration()
    {
        await using var dbContext = CreateContext(await SqlServerTestDatabase.GetConnectionStringAsync());

        Assert.Contains(Target, (await dbContext.Database.GetAppliedMigrationsAsync()).Select(id => id[15..]));
        Assert.False(dbContext.Database.HasPendingModelChanges());
    }

    private static async Task<List<Row>> RowsAsync(AppDbContext dbContext, string table, bool withTitle)
    {
        // The table and the column are fixed names of this test, never input.
        var title = withTitle ? "JobTitle" : "CAST(NULL AS nvarchar(100)) AS JobTitle";
        return await dbContext.Database
            .SqlQueryRaw<Row>($"SELECT Status, {title}, CustomerName, CustomerPhone, Address FROM {table}")
            .ToListAsync();
    }

    private static Task<string> NullableAsync(AppDbContext dbContext, string table) => dbContext.Database
        .SqlQuery<string>($"SELECT IS_NULLABLE AS Value FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = {table} AND COLUMN_NAME = 'CustomerName'")
        .SingleAsync();

    private static AppDbContext CreateContext(string connectionString) =>
        new(new DbContextOptionsBuilder<AppDbContext>().UseSqlServer(connectionString).Options, NoCurrentProvider.Instance);

    // One Job per status with the document in it, with plain SQL as the database was before; every copy differs from the current value.
    private static async Task InsertAsync(AppDbContext dbContext)
    {
        var (userId, providerId, customerId) = (Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid());
        var email = $"document.details.{Guid.NewGuid():N}@example.com";
        var day = new DateOnly(2026, 12, 11);
        var now = DateTimeOffset.UtcNow;
        await dbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO AspNetUsers (Id, UserName, NormalizedUserName, Email, NormalizedEmail, EmailConfirmed, PhoneNumberConfirmed, TwoFactorEnabled, LockoutEnabled, AccessFailedCount)
            VALUES ({userId}, {email}, {email.ToUpperInvariant()}, {email}, {email.ToUpperInvariant()}, 1, 0, 0, 0, 0);
            INSERT INTO Providers (Id, UserId, TimeZoneId, Version, LastEstimateNumber, LastInvoiceNumber, CreatedAt, TrialStartedAt)
            VALUES ({providerId}, {userId}, 'America/Chicago', 0, 4, 4, {now}, {now});
            INSERT INTO Customers (Id, ProviderId, Name, Email, CreatedAt, Version)
            VALUES ({customerId}, {providerId}, 'Current Name', 'test.customer@example.com', {now}, 0);
            INSERT INTO CustomerPhones (CustomerId, Position, Number)
            VALUES ({customerId}, 1, '5552222222'), ({customerId}, 0, '5551111111');
            """);

        var number = 0;
        foreach (var status in All)
        {
            number++;
            if (status is "Draft" or "NotApproved" or "Approved" or "Canceled")
            {
                var (jobId, documentNumber) = (await InsertJobAsync(dbContext, providerId, customerId, day), $"E-{number:0000}");
                await dbContext.Database.ExecuteSqlAsync($"""
                    INSERT INTO Estimates (Id, ProviderId, JobId, Number, Status, CreatedOn, CustomerName, CustomerPhone, Address, Subtotal, Total, Version)
                    VALUES ({Guid.NewGuid()}, {providerId}, {jobId}, {documentNumber}, {status}, {day}, 'Old Name', '5550000000', 'Old address', 10.00, 10.00, 0)
                    """);
            }

            if (status is "Pending" or "Rejected" or "Paid" or "Canceled")
            {
                var (jobId, documentNumber) = (await InsertJobAsync(dbContext, providerId, customerId, day), $"I-{number:0000}");
                DateOnly? rejectedOn = status == "Rejected" ? day : null;
                string? comment = status == "Rejected" ? "Too high" : null;
                await dbContext.Database.ExecuteSqlAsync($"""
                    INSERT INTO Invoices (Id, ProviderId, JobId, Number, Status, CreatedOn, CustomerName, CustomerPhone, Address, Subtotal, Total, Version, RejectedOn, CustomerComment)
                    VALUES ({Guid.NewGuid()}, {providerId}, {jobId}, {documentNumber}, {status}, {day}, 'Old Name', '5550000000', 'Old address', 10.00, 10.00, 0, {rejectedOn}, {comment})
                    """);
            }
        }
    }

    private static async Task<Guid> InsertJobAsync(AppDbContext dbContext, Guid providerId, Guid customerId, DateOnly day)
    {
        var jobId = Guid.NewGuid();
        await dbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO Jobs (Id, ProviderId, CustomerId, Description, Address, Status, CreatedOn, Version)
            VALUES ({jobId}, {providerId}, {customerId}, 'Current title', 'Current address', 'Active', {day}, 0)
            """);
        return jobId;
    }

    private sealed record Row(string Status, string? JobTitle, string? CustomerName, string? CustomerPhone, string? Address);
}