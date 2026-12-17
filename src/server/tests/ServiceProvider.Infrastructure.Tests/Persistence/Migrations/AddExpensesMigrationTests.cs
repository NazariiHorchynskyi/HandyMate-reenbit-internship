// The Migrations folder is treated as generated code (.editorconfig), where nullable annotations need this directive.
#nullable enable

using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Infrastructure.Identity;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence.Migrations;

/// <summary>
/// The <c>AddExpenses</c> migration (Story 6.1, Design Note 6.1-T1, section 1): the <c>Expenses</c> table of a Job's owned
/// Expenses, its foreign key to <c>Jobs</c> with cascade, and the <c>CHECK</c> <c>CK_Expenses_Amount</c> (more than 0 and up
/// to 999999.99); <c>Version</c> comes with <c>AddExpenseVersion</c> (Story 6.2). The tests read and write the shared test database, which every migration has been applied to, with plain
/// SQL; they name no migration. Every write runs in a transaction that is rolled back when the test ends.
/// </summary>
public sealed class AddExpensesMigrationTests
{
    private const string CheckName = "CK_Expenses_Amount";

    [Fact]
    public async Task The_Expenses_table_has_the_columns_of_the_Design_Note()
    {
        await using var dbContext = await CreateContextAsync();

        var columns = await dbContext.Database
            .SqlQuery<ColumnRow>($"""
                SELECT COLUMN_NAME AS Name, DATA_TYPE AS DataType, CHARACTER_MAXIMUM_LENGTH AS MaxLength,
                    CASE WHEN DATA_TYPE = 'decimal' THEN CAST(NUMERIC_PRECISION AS int) END AS Precision,
                    CASE WHEN DATA_TYPE = 'decimal' THEN NUMERIC_SCALE END AS Scale,
                    IS_NULLABLE AS IsNullable
                FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_NAME = 'Expenses'
                ORDER BY COLUMN_NAME
                """)
            .ToListAsync();

        Assert.Equal(
            [
                new ColumnRow("Amount", "decimal", null, 9, 2, "NO"),
                new ColumnRow("Id", "uniqueidentifier", null, null, null, "NO"),
                new ColumnRow("JobId", "uniqueidentifier", null, null, null, "NO"),
                new ColumnRow("Name", "nvarchar", 100, null, null, "NO"),
                new ColumnRow("Position", "int", null, null, null, "NO"),
                new ColumnRow("Version", "int", null, null, null, "NO"),
            ],
            columns);
    }

    [Fact]
    public async Task The_Expenses_cascade_from_their_Job()
    {
        await using var dbContext = await CreateContextAsync();

        var keys = await dbContext.Database
            .SqlQuery<ForeignKeyRow>($"""
                SELECT OBJECT_NAME(parent_object_id) AS TableName, OBJECT_NAME(referenced_object_id) AS ReferencedTable,
                    delete_referential_action_desc AS OnDelete
                FROM sys.foreign_keys
                WHERE OBJECT_NAME(parent_object_id) = 'Expenses'
                """)
            .ToListAsync();

        Assert.Equal([new ForeignKeyRow("Expenses", "Jobs", "CASCADE")], keys);
    }

    [Fact]
    public async Task The_Expenses_table_has_the_amount_CHECK()
    {
        await using var dbContext = await CreateContextAsync();

        var count = await dbContext.Database
            .SqlQuery<int>($"""
                SELECT COUNT(*) AS Value
                FROM sys.check_constraints
                WHERE name = {CheckName} AND parent_object_id = OBJECT_ID(N'Expenses')
                """)
            .SingleAsync();

        Assert.Equal(1, count);
    }

    [Theory]
    [InlineData("0.01")]
    [InlineData("999999.99")]
    public async Task An_amount_from_1_cent_to_999999_99_is_stored(string amount)
    {
        await using var dbContext = await CreateContextAsync();
        await using var transaction = await dbContext.Database.BeginTransactionAsync();
        var jobId = await InsertJobAsync(dbContext, transaction);

        await InsertExpenseAsync(dbContext, jobId, Amount(amount));

        Assert.Equal(
            [Amount(amount)],
            await dbContext.Database.SqlQuery<decimal>($"SELECT Amount AS Value FROM Expenses WHERE JobId = {jobId}").ToListAsync());
    }

    [Theory]
    [InlineData("0")]
    [InlineData("-1.00")]
    [InlineData("1000000.00")]
    public async Task An_amount_of_0_or_less_or_over_999999_99_is_refused_by_the_CHECK(string amount)
    {
        await using var dbContext = await CreateContextAsync();
        await using var transaction = await dbContext.Database.BeginTransactionAsync();
        var jobId = await InsertJobAsync(dbContext, transaction);

        var exception = await Assert.ThrowsAsync<SqlException>(() => InsertExpenseAsync(dbContext, jobId, Amount(amount)));

        Assert.Contains(CheckName, exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Deleting_a_Job_deletes_its_Expenses()
    {
        await using var dbContext = await CreateContextAsync();
        await using var transaction = await dbContext.Database.BeginTransactionAsync();
        var jobId = await InsertJobAsync(dbContext, transaction);
        await InsertExpenseAsync(dbContext, jobId, 12.40m);
        await InsertExpenseAsync(dbContext, jobId, 30m, position: 1);

        await dbContext.Database.ExecuteSqlAsync($"DELETE FROM Jobs WHERE Id = {jobId}");

        Assert.Equal(
            0,
            await dbContext.Database.SqlQuery<int>($"SELECT COUNT(*) AS Value FROM Expenses WHERE JobId = {jobId}").SingleAsync());
    }

    private static decimal Amount(string amount) => decimal.Parse(amount, System.Globalization.CultureInfo.InvariantCulture);

    private static async Task<AppDbContext> CreateContextAsync()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(await SqlServerTestDatabase.GetConnectionStringAsync())
            .Options;
        return new AppDbContext(options, NoCurrentProvider.Instance);
    }

    /// <summary>A user, a Provider, a Customer and a Job of their own, all in <paramref name="transaction"/>.</summary>
    private static async Task<Guid> InsertJobAsync(AppDbContext plain, IDbContextTransaction transaction)
    {
        var email = $"expenses.{Guid.NewGuid():N}@example.com";
        var user = new ApplicationUser
        {
            UserName = email,
            NormalizedUserName = email.ToUpperInvariant(),
            Email = email,
            NormalizedEmail = email.ToUpperInvariant(),
        };
        var provider = Provider.Create(user.Id, DateTimeOffset.UtcNow, "America/Chicago");
        plain.Users.Add(user);
        plain.Providers.Add(provider);
        await plain.SaveChangesAsync();

        // Customers are Provider-owned, so they are written through a context that knows the current Provider; it shares the
        // connection and the transaction, so the rollback removes the Customer too.
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(plain.Database.GetDbConnection())
            .Options;
        await using var owned = new AppDbContext(options, new FixedCurrentProvider(provider.Id));
        await owned.Database.UseTransactionAsync(transaction.GetDbTransaction());
        var customer = Customer.Create(provider.Id, DateTimeOffset.UtcNow, "Test Customer", "test.customer@example.com", [], [], null, null, null);
        owned.Customers.Add(customer);
        await owned.SaveChangesAsync();

        var jobId = Guid.NewGuid();
        var created = DateOnly.FromDateTime(DateTime.UtcNow);
        await plain.Database.ExecuteSqlAsync($"""
            INSERT INTO Jobs (Id, ProviderId, CustomerId, Description, Status, CreatedOn, Version)
            VALUES ({jobId}, {provider.Id}, {customer.Id}, 'Spread mulch', 'Active', {created}, 0)
            """);
        return jobId;
    }

    // Only the amount can be wrong, so a refusal is the CHECK and not another column.
    private static Task<int> InsertExpenseAsync(AppDbContext dbContext, Guid jobId, decimal amount, int position = 0) =>
        dbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO Expenses (Id, JobId, Name, Amount, Position)
            VALUES ({Guid.NewGuid()}, {jobId}, 'Mulch', {amount}, {position})
            """);

    private sealed record ColumnRow(string Name, string DataType, int? MaxLength, int? Precision, int? Scale, string IsNullable);

    private sealed record ForeignKeyRow(string TableName, string ReferencedTable, string OnDelete);

    private sealed record FixedCurrentProvider(Guid? ProviderId) : ICurrentProvider;
}