// The Migrations folder is treated as generated code (.editorconfig), where nullable annotations need this directive.
#nullable enable

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence.Migrations;

/// <summary>
/// The <c>AddInvoiceLink</c> migration (Story 5.3, Design Note 5.3-T1), as <c>AddEstimateLink</c>: <c>LinkToken</c>
/// (<c>varchar(22)</c>, case-sensitive, unique when set) and <c>LinkExpiresAt</c> on the Invoices table, both null for an Invoice
/// that already exists. The backfill test migrates a database of its own to <c>AddInvoices</c> and adds an Invoice with plain SQL.
/// </summary>
public sealed class AddInvoiceLinkMigrationTests
{
    private const string Previous = "AddInvoices";
    private const string Target = "AddInvoiceLink";

    [Fact]
    public async Task An_Invoice_saved_before_the_migration_has_no_link_and_Down_removes_the_columns_and_the_index_and_keeps_it()
    {
        await using var dbContext = CreateContext(await SqlServerTestDatabase.GetNewDatabaseConnectionStringAsync());
        var migrator = dbContext.GetService<IMigrator>();
        await migrator.MigrateAsync(Previous);
        var invoiceId = await InsertInvoiceAsync(dbContext);

        await migrator.MigrateAsync(Target);

        var row = await dbContext.Database
            .SqlQuery<LinkRow>($"SELECT LinkToken, LinkExpiresAt FROM Invoices WHERE Id = {invoiceId}")
            .SingleAsync();
        Assert.Equal(new LinkRow(null, null), row);

        await migrator.MigrateAsync(Previous);

        var columns = await dbContext.Database
            .SqlQuery<string>($"""
                SELECT COLUMN_NAME AS Value FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_NAME = 'Invoices' AND COLUMN_NAME IN ('LinkToken', 'LinkExpiresAt')
                """)
            .ToListAsync();
        Assert.Empty(columns);
        Assert.Equal(0, await dbContext.Database.SqlQuery<int>($"SELECT COUNT(*) AS Value FROM sys.indexes WHERE name = 'IX_Invoices_LinkToken'").SingleAsync());
        Assert.Equal(1, await dbContext.Database.SqlQuery<int>($"SELECT COUNT(*) AS Value FROM Invoices WHERE Id = {invoiceId}").SingleAsync());
    }

    [Fact]
    public async Task The_two_columns_have_the_right_types_the_token_is_case_sensitive_and_unique_only_when_set()
    {
        await using var dbContext = CreateContext(await SqlServerTestDatabase.GetConnectionStringAsync());

        var columns = await dbContext.Database
            .SqlQuery<ColumnRow>($"""
                SELECT COLUMN_NAME AS Name, DATA_TYPE AS DataType, IS_NULLABLE AS IsNullable,
                       CAST(CHARACTER_MAXIMUM_LENGTH AS int) AS MaxLength, COLLATION_NAME AS Collation
                FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_NAME = 'Invoices' AND COLUMN_NAME IN ('LinkToken', 'LinkExpiresAt')
                ORDER BY COLUMN_NAME
                """)
            .ToListAsync();
        var index = await dbContext.Database
            .SqlQuery<IndexRow>($"""
                SELECT is_unique AS IsUnique, has_filter AS HasFilter, filter_definition AS FilterDefinition
                FROM sys.indexes WHERE name = 'IX_Invoices_LinkToken' AND object_id = OBJECT_ID('Invoices')
                """)
            .SingleOrDefaultAsync();

        Assert.Equal(
            [
                new ColumnRow("LinkExpiresAt", "datetimeoffset", "YES", null, null),
                new ColumnRow("LinkToken", "varchar", "YES", 22, "Latin1_General_BIN2"),
            ],
            columns);
        Assert.Equal(new IndexRow(true, true, "([LinkToken] IS NOT NULL)"), index);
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
        var email = $"invoice.link.{Guid.NewGuid():N}@example.com";
        var created = new DateOnly(2026, 12, 8);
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

    private sealed record LinkRow(string? LinkToken, DateTimeOffset? LinkExpiresAt);

    private sealed record ColumnRow(string Name, string DataType, string IsNullable, int? MaxLength, string? Collation);

    private sealed record IndexRow(bool IsUnique, bool HasFilter, string? FilterDefinition);
}
