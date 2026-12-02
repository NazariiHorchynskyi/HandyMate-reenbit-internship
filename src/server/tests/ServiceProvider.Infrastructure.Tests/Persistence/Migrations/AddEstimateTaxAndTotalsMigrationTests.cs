// The Migrations folder is treated as generated code (.editorconfig), where nullable annotations need this directive.
#nullable enable

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence.Migrations;

/// <summary>
/// The <c>AddEstimateTaxAndTotals</c> migration (Story 4.3, Design Note 4.3-T1, sections 3 and 5): five columns on the
/// Estimates table, <c>Subtotal</c> and <c>Total</c> filled from the Line items of an Estimate that already exists (tax
/// none), the default dropped, and <c>decimal(13,2)</c> money. The backfill test builds a database of its own, migrates it to
/// the migration before this one, adds an Estimate with Line items with plain SQL, then applies this migration.
/// </summary>
public sealed class AddEstimateTaxAndTotalsMigrationTests
{
    private const string Previous = "AddEstimateLineItemQuantityCheck";
    private const string Target = "AddEstimateTaxAndTotals";

    [Fact]
    public async Task An_Estimate_saved_before_the_migration_gets_its_Subtotal_and_Total_from_its_Line_items_and_no_tax()
    {
        await using var dbContext = await CreateContextAsync(await SqlServerTestDatabase.GetNewDatabaseConnectionStringAsync());
        var migrator = dbContext.GetService<IMigrator>();
        await migrator.MigrateAsync(Previous);
        var (withItems, withoutItems) = (Guid.NewGuid(), Guid.NewGuid());
        await InsertEstimateAsync(dbContext, withItems, [(45.00m, 2), (80.50m, 1), (0.99m, 3)]);
        await InsertEstimateAsync(dbContext, withoutItems, []);
        var largest = Guid.NewGuid();
        await InsertEstimateAsync(dbContext, largest, [.. Enumerable.Repeat((999_999.99m, 999), 20)]);

        await migrator.MigrateAsync(Target);

        var rows = await dbContext.Database
            .SqlQuery<MoneyRow>($"""
                SELECT Id, TaxName, TaxRate, Subtotal, Tax, Total FROM Estimates WHERE Id IN ({withItems}, {withoutItems}, {largest}) ORDER BY Subtotal
                """)
            .ToListAsync();
        Assert.Equal(
            [
                new MoneyRow(withoutItems, null, null, 0m, null, 0m),
                new MoneyRow(withItems, null, null, 173.47m, null, 173.47m),
                new MoneyRow(largest, null, null, 19_979_999_800.20m, null, 19_979_999_800.20m),
            ],
            rows);
    }

    [Fact]
    public async Task Down_removes_the_five_columns_and_keeps_the_Estimates()
    {
        await using var dbContext = await CreateContextAsync(await SqlServerTestDatabase.GetNewDatabaseConnectionStringAsync());
        var migrator = dbContext.GetService<IMigrator>();
        await migrator.MigrateAsync(Target);
        var estimateId = Guid.NewGuid();
        await InsertEstimateWithMoneyAsync(dbContext, estimateId);

        await migrator.MigrateAsync(Previous);

        var columns = await dbContext.Database
            .SqlQuery<string>($"""
                SELECT COLUMN_NAME AS Value FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_NAME = 'Estimates' AND COLUMN_NAME IN ('TaxName', 'TaxRate', 'Subtotal', 'Tax', 'Total')
                """)
            .ToListAsync();
        Assert.Empty(columns);
        Assert.Equal(1, await dbContext.Database.SqlQuery<int>($"SELECT COUNT(*) AS Value FROM Estimates WHERE Id = {estimateId}").SingleAsync());
        Assert.Equal(1, await dbContext.Database.SqlQuery<int>($"SELECT COUNT(*) AS Value FROM EstimateLineItems WHERE EstimateId = {estimateId}").SingleAsync());
    }

    [Fact]
    public async Task The_five_columns_have_the_right_types_and_no_default_is_left()
    {
        await using var dbContext = await CreateContextAsync(await SqlServerTestDatabase.GetConnectionStringAsync());

        var columns = await dbContext.Database
            .SqlQuery<ColumnRow>($"""
                SELECT COLUMN_NAME AS Name, DATA_TYPE AS DataType, IS_NULLABLE AS IsNullable, COLUMN_DEFAULT AS DefaultValue,
                       CAST(NUMERIC_PRECISION AS int) AS NumericPrecision, CAST(NUMERIC_SCALE AS int) AS NumericScale
                FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_NAME = 'Estimates' AND COLUMN_NAME IN ('TaxName', 'TaxRate', 'Subtotal', 'Tax', 'Total')
                ORDER BY COLUMN_NAME
                """)
            .ToListAsync();

        Assert.Equal(
            [
                new ColumnRow("Subtotal", "decimal", "NO", null, 13, 2),
                new ColumnRow("Tax", "decimal", "YES", null, 13, 2),
                new ColumnRow("TaxName", "nvarchar", "YES", null, null, null),
                new ColumnRow("TaxRate", "decimal", "YES", null, 6, 3),
                new ColumnRow("Total", "decimal", "NO", null, 13, 2),
            ],
            columns);
    }

    [Fact]
    public async Task The_model_has_no_pending_changes_after_the_migration()
    {
        await using var dbContext = await CreateContextAsync(await SqlServerTestDatabase.GetConnectionStringAsync());

        Assert.False(dbContext.Database.HasPendingModelChanges());
    }

    private static async Task<AppDbContext> CreateContextAsync(string connectionString)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>().UseSqlServer(connectionString).Options;
        return await Task.FromResult(new AppDbContext(options, NoCurrentProvider.Instance));
    }

    // A user, a Provider, a Customer, a Job and an Estimate with its Line items, with plain SQL as the database was before.
    private static async Task InsertEstimateAsync(AppDbContext dbContext, Guid estimateId, (decimal Price, int Quantity)[] items, bool withMoney = false)
    {
        var (userId, providerId, customerId, jobId) = (Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid());
        var email = $"totals.{Guid.NewGuid():N}@example.com";
        var created = new DateOnly(2026, 12, 1);
        var now = DateTimeOffset.UtcNow;
        await dbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO AspNetUsers (Id, UserName, NormalizedUserName, Email, NormalizedEmail, EmailConfirmed, PasswordHash, SecurityStamp, ConcurrencyStamp,
                                     PhoneNumberConfirmed, TwoFactorEnabled, LockoutEnabled, AccessFailedCount)
            VALUES ({userId}, {email}, {email.ToUpperInvariant()}, {email}, {email.ToUpperInvariant()}, 1, NULL, NULL, NULL, 0, 0, 0, 0)
            """);
        await dbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO Providers (Id, UserId, TimeZoneId, Version, LastEstimateNumber, CreatedAt, TrialStartedAt)
            VALUES ({providerId}, {userId}, 'America/Chicago', 0, 0, {now}, {now})
            """);
        await dbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO Customers (Id, ProviderId, Name, Email, CreatedAt, Version)
            VALUES ({customerId}, {providerId}, 'Test Customer', 'test.customer@example.com', {now}, 0)
            """);
        await dbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO Jobs (Id, ProviderId, CustomerId, Description, Status, CreatedOn, Version)
            VALUES ({jobId}, {providerId}, {customerId}, 'Fix kitchen sink', 'Active', {created}, 0)
            """);
        if (withMoney)
        {
            await dbContext.Database.ExecuteSqlAsync($"""
                INSERT INTO Estimates (Id, ProviderId, JobId, Number, Status, CreatedOn, CustomerName, Version, Subtotal, Total)
                VALUES ({estimateId}, {providerId}, {jobId}, 'E-0001', 'Draft', {created}, 'Test Customer', 0, 10.00, 10.00)
                """);
        }
        else
        {
            await dbContext.Database.ExecuteSqlAsync($"""
                INSERT INTO Estimates (Id, ProviderId, JobId, Number, Status, CreatedOn, CustomerName, Version)
                VALUES ({estimateId}, {providerId}, {jobId}, 'E-0001', 'Draft', {created}, 'Test Customer', 0)
                """);
        }
        for (var position = 0; position < items.Length; position++)
        {
            var (price, quantity) = items[position];
            await dbContext.Database.ExecuteSqlAsync($"""
                INSERT INTO EstimateLineItems (Id, EstimateId, Position, Name, UnitPrice, Type, TaxStatus, Quantity)
                VALUES ({Guid.NewGuid()}, {estimateId}, {position}, 'Item', {price}, 'Material', 'Taxable', {quantity})
                """);
        }
    }

    // On the migrated schema: the Estimate carries its money and one Line item.
    private static async Task InsertEstimateWithMoneyAsync(AppDbContext dbContext, Guid estimateId)
    {
        await InsertEstimateAsync(dbContext, estimateId, [(10.00m, 1)], withMoney: true);
    }

    private sealed record MoneyRow(Guid Id, string? TaxName, decimal? TaxRate, decimal Subtotal, decimal? Tax, decimal Total);

    private sealed record ColumnRow(string Name, string DataType, string IsNullable, string? DefaultValue, int? NumericPrecision, int? NumericScale);
}
