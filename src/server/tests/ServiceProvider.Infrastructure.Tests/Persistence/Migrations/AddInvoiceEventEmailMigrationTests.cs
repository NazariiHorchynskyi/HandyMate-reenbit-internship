// The Migrations folder is treated as generated code (.editorconfig), where nullable annotations need this directive.
#nullable enable

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence.Migrations;

/// <summary>
/// The <c>AddInvoiceEventEmail</c> migration (Story 5.10, Design Note 5.10/5.11-T1, decisions 9 and 10, alternative C-A): the four
/// email columns on <c>InvoiceEvents</c> and the filtered index of the poll. An event that already exists is marked as sent
/// (<c>EmailSentAt = OccurredAt</c>), so the payments made before the feature are not mailed; an event saved after the migration is
/// due. <c>Down</c> removes the columns and keeps the event.
/// </summary>
public sealed class AddInvoiceEventEmailMigrationTests
{
    private const string Previous = "AddInvoiceRejection";
    private const string Target = "AddInvoiceEventEmail";

    [Fact]
    public async Task An_event_saved_before_the_migration_is_marked_sent_and_one_saved_after_it_is_due_and_Down_removes_the_columns_and_keeps_the_events()
    {
        await using var dbContext = CreateContext(await SqlServerTestDatabase.GetNewDatabaseConnectionStringAsync());
        var migrator = dbContext.GetService<IMigrator>();
        await migrator.MigrateAsync(Previous);
        var (old, occurredAt, invoiceId, providerId) = await InsertOldEventAsync(dbContext);

        await migrator.MigrateAsync(Target);

        var oldRow = await dbContext.Database
            .SqlQuery<EmailRow>($"SELECT EmailAttempts, EmailDueAt, EmailSentAt, EmailFailedAt FROM InvoiceEvents WHERE Id = {old}")
            .SingleAsync();
        Assert.Equal(new EmailRow(0, null, occurredAt, null), oldRow);

        var fresh = Guid.NewGuid();
        await dbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO InvoiceEvents (Id, ProviderId, InvoiceId, Type, OccurredAt, [On], Comment)
            VALUES ({fresh}, {providerId}, {invoiceId}, 'InvoiceRejected', {DateTimeOffset.UtcNow}, {new DateOnly(2026, 12, 12)}, 'Too high')
            """);
        var freshRow = await dbContext.Database
            .SqlQuery<EmailRow>($"SELECT EmailAttempts, EmailDueAt, EmailSentAt, EmailFailedAt FROM InvoiceEvents WHERE Id = {fresh}")
            .SingleAsync();
        Assert.Equal(new EmailRow(0, null, null, null), freshRow);

        await migrator.MigrateAsync(Previous);

        Assert.DoesNotContain(await ColumnsAsync(dbContext), column => column.Name.StartsWith("Email", StringComparison.Ordinal));
        Assert.Equal(1, await dbContext.Database.SqlQuery<int>($"SELECT COUNT(*) AS Value FROM InvoiceEvents WHERE Id = {old}").SingleAsync());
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
            .SqlQuery<string>($"SELECT filter_definition AS Value FROM sys.indexes WHERE name = 'IX_InvoiceEvents_EmailDue' AND object_id = OBJECT_ID('InvoiceEvents')")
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
            FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'InvoiceEvents' ORDER BY COLUMN_NAME
            """)
        .ToListAsync();

    private static AppDbContext CreateContext(string connectionString) =>
        new(new DbContextOptionsBuilder<AppDbContext>().UseSqlServer(connectionString).Options, NoCurrentProvider.Instance);

    // A user, a Provider, a Customer, a Job, a Paid Invoice and its event, with plain SQL as the database was before.
    private static async Task<(Guid EventId, DateTimeOffset OccurredAt, Guid InvoiceId, Guid ProviderId)> InsertOldEventAsync(AppDbContext dbContext)
    {
        var (userId, providerId, customerId, jobId, invoiceId, eventId) = (Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid());
        var email = $"invoice.email.{Guid.NewGuid():N}@example.com";
        var day = new DateOnly(2026, 12, 6);
        var occurredAt = new DateTimeOffset(2026, 12, 6, 15, 0, 0, TimeSpan.Zero);
        await dbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO AspNetUsers (Id, UserName, NormalizedUserName, Email, NormalizedEmail, EmailConfirmed, PhoneNumberConfirmed, TwoFactorEnabled, LockoutEnabled, AccessFailedCount)
            VALUES ({userId}, {email}, {email.ToUpperInvariant()}, {email}, {email.ToUpperInvariant()}, 1, 0, 0, 0, 0);
            INSERT INTO Providers (Id, UserId, TimeZoneId, Version, LastEstimateNumber, LastInvoiceNumber, CreatedAt, TrialStartedAt)
            VALUES ({providerId}, {userId}, 'America/Chicago', 0, 1, 1, {occurredAt}, {occurredAt});
            INSERT INTO Customers (Id, ProviderId, Name, Email, CreatedAt, Version)
            VALUES ({customerId}, {providerId}, 'Test Customer', 'test.customer@example.com', {occurredAt}, 0);
            INSERT INTO Jobs (Id, ProviderId, CustomerId, Description, Status, CreatedOn, Version)
            VALUES ({jobId}, {providerId}, {customerId}, 'Fix kitchen sink', 'Active', {day}, 0);
            INSERT INTO Invoices (Id, ProviderId, JobId, Number, Status, CreatedOn, CustomerName, Subtotal, Total, Version, PaidOn, PaidAt, PaymentMethod)
            VALUES ({invoiceId}, {providerId}, {jobId}, 'I-0001', 'Paid', {day}, 'Test Customer', 10.00, 10.00, 1, {day}, {occurredAt}, 'Online');
            INSERT INTO InvoiceEvents (Id, ProviderId, InvoiceId, Type, OccurredAt, [On], Comment)
            VALUES ({eventId}, {providerId}, {invoiceId}, 'InvoicePaid', {occurredAt}, {day}, NULL);
            """);
        return (eventId, occurredAt, invoiceId, providerId);
    }

    private sealed record EmailRow(int EmailAttempts, DateTimeOffset? EmailDueAt, DateTimeOffset? EmailSentAt, DateTimeOffset? EmailFailedAt);

    private sealed record ColumnRow(string Name, string DataType, string IsNullable);
}
