// The Migrations folder is treated as generated code (.editorconfig), where nullable annotations need this directive.
#nullable enable

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence.Migrations;

/// <summary>
/// The <c>AddExpenseVersion</c> migration (Story 6.2, Design Note 6.2-T1, decision A): one new column on the Expenses table,
/// so an Expense saved before it starts at version 0, and <c>Down</c> drops it and keeps the Expense.
/// </summary>
public sealed class AddExpenseVersionMigrationTests
{
    private const string Previous = "AddExpenses";
    private const string Target = "AddExpenseVersion";

    [Fact]
    public async Task An_Expense_saved_before_the_migration_has_version_0_and_Down_removes_the_column_and_keeps_the_Expense()
    {
        await using var dbContext = CreateContext(await SqlServerTestDatabase.GetNewDatabaseConnectionStringAsync());
        var migrator = dbContext.GetService<IMigrator>();
        await migrator.MigrateAsync(Previous);
        var expenseId = await InsertExpenseAsync(dbContext);

        await migrator.MigrateAsync(Target);

        Assert.Equal(
            0,
            await dbContext.Database.SqlQuery<int>($"SELECT Version AS Value FROM Expenses WHERE Id = {expenseId}").SingleAsync());

        await migrator.MigrateAsync(Previous);

        Assert.DoesNotContain(await ColumnsAsync(dbContext), column => column.Name == "Version");
        Assert.Equal(
            12.40m,
            await dbContext.Database.SqlQuery<decimal>($"SELECT Amount AS Value FROM Expenses WHERE Id = {expenseId}").SingleAsync());
    }

    [Fact]
    public async Task Expenses_Version_is_an_int_that_is_not_null_and_defaults_to_0()
    {
        await using var dbContext = CreateContext(await SqlServerTestDatabase.GetConnectionStringAsync());

        Assert.Equal(
            new ColumnRow("Version", "int", "NO", "((0))"),
            (await ColumnsAsync(dbContext)).Single(column => column.Name == "Version"));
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
            SELECT COLUMN_NAME AS Name, DATA_TYPE AS DataType, IS_NULLABLE AS IsNullable, COLUMN_DEFAULT AS DefaultValue
            FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'Expenses' ORDER BY COLUMN_NAME
            """)
        .ToListAsync();

    private static AppDbContext CreateContext(string connectionString) =>
        new(new DbContextOptionsBuilder<AppDbContext>().UseSqlServer(connectionString).Options, NoCurrentProvider.Instance);

    // A user, a Provider, a Customer, a Job and one Expense of it, with plain SQL as the database was before.
    private static async Task<Guid> InsertExpenseAsync(AppDbContext dbContext)
    {
        var (userId, providerId, customerId, jobId, expenseId) = (Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid());
        var email = $"expense.version.{Guid.NewGuid():N}@example.com";
        var day = new DateOnly(2026, 12, 15);
        var now = DateTimeOffset.UtcNow;
        await dbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO AspNetUsers (Id, UserName, NormalizedUserName, Email, NormalizedEmail, EmailConfirmed, PhoneNumberConfirmed, TwoFactorEnabled, LockoutEnabled, AccessFailedCount)
            VALUES ({userId}, {email}, {email.ToUpperInvariant()}, {email}, {email.ToUpperInvariant()}, 1, 0, 0, 0, 0);
            INSERT INTO Providers (Id, UserId, TimeZoneId, Version, CreatedAt, TrialStartedAt)
            VALUES ({providerId}, {userId}, 'America/Chicago', 0, {now}, {now});
            INSERT INTO Customers (Id, ProviderId, Name, Email, CreatedAt, Version)
            VALUES ({customerId}, {providerId}, 'Test Customer', 'test.customer@example.com', {now}, 0);
            INSERT INTO Jobs (Id, ProviderId, CustomerId, Description, Status, CreatedOn, Version)
            VALUES ({jobId}, {providerId}, {customerId}, 'Spread mulch', 'Active', {day}, 1);
            INSERT INTO Expenses (Id, JobId, Name, Amount, Position)
            VALUES ({expenseId}, {jobId}, 'Fuel', 12.40, 0);
            """);
        return expenseId;
    }

    private sealed record ColumnRow(string Name, string DataType, string IsNullable, string? DefaultValue);
}