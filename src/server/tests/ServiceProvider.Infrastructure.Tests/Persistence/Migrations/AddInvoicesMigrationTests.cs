// The Migrations folder is treated as generated code (.editorconfig), where nullable annotations need this directive.
#nullable enable

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence.Migrations;

/// <summary>
/// The <c>AddInvoices</c> migration (Story 5.1, Design Note 5.1-T1): the <c>Invoices</c> and <c>InvoiceLineItems</c> tables in
/// the shape of the Estimate's (without the link and the answer), their checks, unique indexes and foreign keys, and
/// <c>Providers.LastInvoiceNumber</c>, 0 for a Provider that already exists.
/// </summary>
public sealed class AddInvoicesMigrationTests
{
    private const string Previous = "AddEstimateAnswer";
    private const string Target = "AddInvoices";

    [Fact]
    public async Task A_Provider_saved_before_the_migration_has_LastInvoiceNumber_0_and_Down_removes_it_all_and_keeps_the_Provider()
    {
        await using var dbContext = CreateContext(await SqlServerTestDatabase.GetNewDatabaseConnectionStringAsync());
        var migrator = dbContext.GetService<IMigrator>();
        await migrator.MigrateAsync(Previous);
        var providerId = await InsertProviderAsync(dbContext);

        await migrator.MigrateAsync(Target);

        Assert.Equal(0, await dbContext.Database.SqlQuery<int>($"SELECT LastInvoiceNumber AS Value FROM Providers WHERE Id = {providerId}").SingleAsync());

        await migrator.MigrateAsync(Previous);

        Assert.Equal(0, await dbContext.Database.SqlQuery<int>($"SELECT COUNT(*) AS Value FROM sys.tables WHERE name IN ('Invoices', 'InvoiceLineItems')").SingleAsync());
        Assert.Equal(0, await dbContext.Database.SqlQuery<int>($"SELECT COUNT(*) AS Value FROM sys.columns WHERE object_id = OBJECT_ID('Providers') AND name = 'LastInvoiceNumber'").SingleAsync());
        Assert.Equal(1, await dbContext.Database.SqlQuery<int>($"SELECT COUNT(*) AS Value FROM Providers WHERE Id = {providerId}").SingleAsync());
    }

    [Fact]
    public async Task The_Invoice_tables_have_the_Estimate_columns_without_the_answer()
    {
        await using var dbContext = CreateContext(await SqlServerTestDatabase.GetConnectionStringAsync());

        // The link columns came with AddInvoiceLink (Design Note 5.3-T1) in the Estimate's types, so only the answer is Estimate-only.
        // AddInvoiceAnswer (Design Note 5.9-T1) gave the Invoice its own answer: CustomerComment in the Estimate's type, and PaidOn and RejectedOn (dates) PaidAt (Pay, Invoice-only) and PaymentMethod.
        string[] estimateOnly = ["ApprovedOn", "NotApprovedOn"];
        string[] invoiceOnly = ["PaidOn", "RejectedOn", "PaidAt", "PaymentMethod"];

        var estimates = (await ColumnsAsync(dbContext, "Estimates")).Where(column => !estimateOnly.Contains(column.Name));
        var estimateItems = (await ColumnsAsync(dbContext, "EstimateLineItems")).Select(column => column.Name == "EstimateId" ? column with { Name = "InvoiceId" } : column);

        Assert.Equal(estimates, (await ColumnsAsync(dbContext, "Invoices")).Where(column => !invoiceOnly.Contains(column.Name)));
        Assert.Equal(estimateItems.OrderBy(column => column.Name, StringComparer.Ordinal), await ColumnsAsync(dbContext, "InvoiceLineItems"));
        Assert.Equal(
            "int|NO|((0))",
            await dbContext.Database.SqlQuery<string>($"""
                SELECT DATA_TYPE + '|' + IS_NULLABLE + '|' + COLUMN_DEFAULT AS Value FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_NAME = 'Providers' AND COLUMN_NAME = 'LastInvoiceNumber'
                """).SingleAsync());
    }

    [Fact]
    public async Task The_checks_the_unique_indexes_and_the_foreign_keys_are_the_agreed_ones()
    {
        await using var dbContext = CreateContext(await SqlServerTestDatabase.GetConnectionStringAsync());

        var status = await dbContext.Database
            .SqlQuery<string>($"SELECT definition AS Value FROM sys.check_constraints WHERE name = 'CK_Invoices_Status'")
            .SingleAsync();
        var quantity = await dbContext.Database
            .SqlQuery<string>($"SELECT definition AS Value FROM sys.check_constraints WHERE name = 'CK_InvoiceLineItems_Quantity'")
            .SingleAsync();
        var uniqueIndexes = await dbContext.Database
            .SqlQuery<string>($"SELECT name AS Value FROM sys.indexes WHERE object_id = OBJECT_ID('Invoices') AND is_unique = 1 AND is_primary_key = 0 ORDER BY name")
            .ToListAsync();
        var foreignKeys = await dbContext.Database
            .SqlQuery<string>($"""
                SELECT OBJECT_NAME(parent_object_id) + '>' + OBJECT_NAME(referenced_object_id) + ':' + delete_referential_action_desc AS Value
                FROM sys.foreign_keys WHERE parent_object_id IN (OBJECT_ID('Invoices'), OBJECT_ID('InvoiceLineItems'))
                ORDER BY 1
                """)
            .ToListAsync();

        Assert.All(["Pending", "Rejected", "Paid", "Canceled"], name => Assert.Contains($"N'{name}'", status, StringComparison.Ordinal));
        Assert.Contains("999", quantity, StringComparison.Ordinal);
        // IX_Invoices_LinkToken came with AddInvoiceLink (Design Note 5.3-T1).
        Assert.Equal(["IX_Invoices_JobId", "IX_Invoices_LinkToken", "IX_Invoices_ProviderId_Number"], uniqueIndexes);
        Assert.Equal(["InvoiceLineItems>Invoices:CASCADE", "Invoices>Jobs:NO_ACTION", "Invoices>Providers:CASCADE"], foreignKeys);
    }

    [Fact]
    public async Task The_model_has_no_pending_changes_after_the_migration()
    {
        await using var dbContext = CreateContext(await SqlServerTestDatabase.GetConnectionStringAsync());

        Assert.Contains(Target, (await dbContext.Database.GetAppliedMigrationsAsync()).Select(id => id[15..]));
        Assert.False(dbContext.Database.HasPendingModelChanges());
    }

    private static Task<List<ColumnRow>> ColumnsAsync(AppDbContext dbContext, string table) => dbContext.Database
        .SqlQuery<ColumnRow>($"""
            SELECT COLUMN_NAME AS Name, DATA_TYPE AS DataType, IS_NULLABLE AS IsNullable,
                   CAST(CHARACTER_MAXIMUM_LENGTH AS int) AS MaxLength, CAST(NUMERIC_PRECISION AS int) AS Precision,
                   CAST(NUMERIC_SCALE AS int) AS Scale, COLLATION_NAME AS Collation
            FROM INFORMATION_SCHEMA.COLUMNS
            WHERE TABLE_NAME = {table}
            ORDER BY COLUMN_NAME
            """)
        .ToListAsync();

    private static AppDbContext CreateContext(string connectionString) =>
        new(new DbContextOptionsBuilder<AppDbContext>().UseSqlServer(connectionString).Options, NoCurrentProvider.Instance);

    // A user and a Provider, with plain SQL as the database was before.
    private static async Task<Guid> InsertProviderAsync(AppDbContext dbContext)
    {
        var (userId, providerId) = (Guid.NewGuid(), Guid.NewGuid());
        var email = $"invoices.{Guid.NewGuid():N}@example.com";
        var now = DateTimeOffset.UtcNow;
        await dbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO AspNetUsers (Id, UserName, NormalizedUserName, Email, NormalizedEmail, EmailConfirmed, PhoneNumberConfirmed, TwoFactorEnabled, LockoutEnabled, AccessFailedCount)
            VALUES ({userId}, {email}, {email.ToUpperInvariant()}, {email}, {email.ToUpperInvariant()}, 1, 0, 0, 0, 0);
            INSERT INTO Providers (Id, UserId, TimeZoneId, Version, LastEstimateNumber, CreatedAt, TrialStartedAt)
            VALUES ({providerId}, {userId}, 'America/Chicago', 0, 3, {now}, {now});
            """);
        return providerId;
    }

    private sealed record ColumnRow(string Name, string DataType, string IsNullable, int? MaxLength, int? Precision, int? Scale, string? Collation);
}
