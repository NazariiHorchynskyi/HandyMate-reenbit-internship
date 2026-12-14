// The Migrations folder is treated as generated code (.editorconfig), where nullable annotations need this directive.
#nullable enable

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence.Migrations;

/// <summary>
/// The <c>AddInvoicePayment</c> migration (Story 5.9, Design Note 5.9-T1): <c>PaidAt</c> and <c>PaymentMethod</c> (<c>nvarchar(20)</c>, CHECK Online or Cash)
/// on the Invoices table, null for an Invoice that already exists, and the table <c>InvoiceEvents</c>. The backfill
/// test migrates a database of its own to <c>AddInvoiceAnswer</c> and adds an Invoice with plain SQL.
/// </summary>
public sealed class AddInvoicePaymentMigrationTests
{
    private const string Previous = "AddInvoiceAnswer";
    private const string Target = "AddInvoicePayment";

    [Fact]
    public async Task An_Invoice_saved_before_the_migration_has_no_payment_and_Down_removes_the_columns_and_the_table_and_keeps_it()
    {
        await using var dbContext = CreateContext(await SqlServerTestDatabase.GetNewDatabaseConnectionStringAsync());
        var migrator = dbContext.GetService<IMigrator>();
        await migrator.MigrateAsync(Previous);
        var invoiceId = await InsertInvoiceAsync(dbContext);

        await migrator.MigrateAsync(Target);

        var row = await dbContext.Database
            .SqlQuery<PaymentRow>($"SELECT PaidAt, PaymentMethod FROM Invoices WHERE Id = {invoiceId}")
            .SingleAsync();
        Assert.Equal(new PaymentRow(null, null), row);

        await migrator.MigrateAsync(Previous);

        var columns = await dbContext.Database
            .SqlQuery<string>($"""
                SELECT COLUMN_NAME AS Value FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_NAME = 'Invoices' AND COLUMN_NAME IN ('PaidAt', 'PaymentMethod')
                """)
            .ToListAsync();
        Assert.Empty(columns);
        Assert.Equal(0, await dbContext.Database.SqlQuery<int>($"SELECT COUNT(*) AS Value FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME = 'InvoiceEvents'").SingleAsync());
        Assert.Equal(1, await dbContext.Database.SqlQuery<int>($"SELECT COUNT(*) AS Value FROM Invoices WHERE Id = {invoiceId}").SingleAsync());
    }

    [Fact]
    public async Task The_two_columns_have_the_right_types_and_are_nullable()
    {
        await using var dbContext = CreateContext(await SqlServerTestDatabase.GetConnectionStringAsync());

        var columns = await dbContext.Database
            .SqlQuery<ColumnRow>($"""
                SELECT COLUMN_NAME AS Name, DATA_TYPE AS DataType, IS_NULLABLE AS IsNullable,
                       CAST(CHARACTER_MAXIMUM_LENGTH AS int) AS MaxLength
                FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_NAME = 'Invoices' AND COLUMN_NAME IN ('PaidAt', 'PaymentMethod')
                ORDER BY COLUMN_NAME
                """)
            .ToListAsync();

        Assert.Equal(
            [
                new ColumnRow("PaidAt", "datetimeoffset", "YES", null),
                new ColumnRow("PaymentMethod", "nvarchar", "YES", 20),
            ],
            columns);
    }

    [Fact]
    // The Email* columns come with AddInvoiceEventEmail (5.10/5.11-T1) and are checked by its own test.
    public async Task The_InvoiceEvents_table_has_its_columns_the_Invoice_foreign_key_and_the_type_CHECK()
    {
        await using var dbContext = CreateContext(await SqlServerTestDatabase.GetConnectionStringAsync());

        var columns = await dbContext.Database
            .SqlQuery<string>($"SELECT COLUMN_NAME AS Value FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'InvoiceEvents' AND COLUMN_NAME NOT LIKE 'Email%' ORDER BY COLUMN_NAME")
            .ToListAsync();
        var check = await dbContext.Database
            .SqlQuery<string>($"SELECT CHECK_CLAUSE AS Value FROM INFORMATION_SCHEMA.CHECK_CONSTRAINTS WHERE CONSTRAINT_NAME = 'CK_InvoiceEvents_Type'")
            .SingleAsync();
        var foreignKeys = await dbContext.Database
            .SqlQuery<string>($"SELECT name AS Value FROM sys.foreign_keys WHERE parent_object_id = OBJECT_ID('InvoiceEvents') AND delete_referential_action = 0")
            .ToListAsync();
        var invoiceIndex = await dbContext.Database
            .SqlQuery<int>($"SELECT COUNT(*) AS Value FROM sys.indexes WHERE name = 'IX_InvoiceEvents_InvoiceId'")
            .SingleAsync();

        Assert.Equal(["Comment", "Id", "InvoiceId", "OccurredAt", "On", "ProviderId", "Type"], columns);
        Assert.Contains("InvoicePaid", check, StringComparison.Ordinal);
        Assert.Contains("FK_InvoiceEvents_Invoices_InvoiceId", foreignKeys);
        Assert.Equal(1, invoiceIndex);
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

    // A user, a Provider, a Customer, a Job and a Pending Invoice, with plain SQL as the database was before.
    private static async Task<Guid> InsertInvoiceAsync(AppDbContext dbContext)
    {
        var (userId, providerId, customerId, jobId, invoiceId) = (Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid());
        var email = $"invoice.payment.{Guid.NewGuid():N}@example.com";
        var created = new DateOnly(2026, 12, 11);
        var now = DateTimeOffset.UtcNow;
        await dbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO AspNetUsers (Id, UserName, NormalizedUserName, Email, NormalizedEmail, EmailConfirmed, PhoneNumberConfirmed, TwoFactorEnabled, LockoutEnabled, AccessFailedCount)
            VALUES ({userId}, {email}, {email.ToUpperInvariant()}, {email}, {email.ToUpperInvariant()}, 1, 0, 0, 0, 0);
            INSERT INTO Providers (Id, UserId, TimeZoneId, Version, LastEstimateNumber, LastInvoiceNumber, CreatedAt, TrialStartedAt)
            VALUES ({providerId}, {userId}, 'America/Chicago', 0, 1, 1, {now}, {now});
            INSERT INTO Customers (Id, ProviderId, Name, Email, CreatedAt, Version)
            VALUES ({customerId}, {providerId}, 'Test Customer', 'test.customer@example.com', {now}, 0);
            INSERT INTO Jobs (Id, ProviderId, CustomerId, Description, Status, CreatedOn, Version)
            VALUES ({jobId}, {providerId}, {customerId}, 'Fix kitchen sink', 'Active', {created}, 0);
            INSERT INTO Invoices (Id, ProviderId, JobId, Number, Status, CreatedOn, CustomerName, Subtotal, Total, Version)
            VALUES ({invoiceId}, {providerId}, {jobId}, 'I-0001', 'Pending', {created}, 'Test Customer', 10.00, 10.00, 0);
            """);
        return invoiceId;
    }

    private sealed record PaymentRow(DateTimeOffset? PaidAt, string? PaymentMethod);

    private sealed record ColumnRow(string Name, string DataType, string IsNullable, int? MaxLength);
}