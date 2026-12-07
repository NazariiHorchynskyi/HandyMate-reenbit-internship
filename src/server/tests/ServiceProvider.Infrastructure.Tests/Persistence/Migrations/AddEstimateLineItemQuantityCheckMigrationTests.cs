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
/// The <c>AddEstimateLineItemQuantityCheck</c> migration (Story 4.2, Design Note 4.2-T1, section 2 and risk 7): the
/// <c>CHECK</c> <c>CK_EstimateLineItems_Quantity</c> keeps a Line item quantity from 1 to 999. The tests read and write the
/// shared test database, which every migration has been applied to, with plain SQL; they name no migration. Every write of
/// a test runs in a transaction that is rolled back when the test ends, so no row is left behind.
/// </summary>
public sealed class AddEstimateLineItemQuantityCheckMigrationTests
{
    private const string CheckName = "CK_EstimateLineItems_Quantity";

    [Fact]
    public async Task The_EstimateLineItems_table_has_the_quantity_CHECK()
    {
        await using var dbContext = await CreateContextAsync();

        var count = await dbContext.Database
            .SqlQuery<int>($"""
                SELECT COUNT(*) AS Value
                FROM sys.check_constraints
                WHERE name = {CheckName} AND parent_object_id = OBJECT_ID(N'EstimateLineItems')
                """)
            .SingleAsync();

        Assert.Equal(1, count);
    }

    [Theory]
    [InlineData(1)]
    [InlineData(999)]
    public async Task A_quantity_from_1_to_999_is_stored(int quantity)
    {
        await using var dbContext = await CreateContextAsync();
        await using var transaction = await dbContext.Database.BeginTransactionAsync();
        var estimateId = await InsertEstimateAsync(dbContext, transaction);

        await InsertLineItemAsync(dbContext, estimateId, quantity);

        Assert.Equal(
            [quantity],
            await dbContext.Database.SqlQuery<int>($"SELECT Quantity AS Value FROM EstimateLineItems WHERE EstimateId = {estimateId}").ToListAsync());
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    [InlineData(1000)]
    [InlineData(int.MaxValue)]
    public async Task A_quantity_outside_1_to_999_is_refused(int quantity)
    {
        await using var dbContext = await CreateContextAsync();
        await using var transaction = await dbContext.Database.BeginTransactionAsync();
        var estimateId = await InsertEstimateAsync(dbContext, transaction);

        var exception = await Assert.ThrowsAsync<SqlException>(() => InsertLineItemAsync(dbContext, estimateId, quantity));

        Assert.Contains(CheckName, exception.Message, StringComparison.Ordinal);
        Assert.Equal(0, await CountLineItemsAsync(dbContext, estimateId));
    }

    [Fact]
    public async Task A_stored_quantity_cannot_be_changed_to_1000()
    {
        await using var dbContext = await CreateContextAsync();
        await using var transaction = await dbContext.Database.BeginTransactionAsync();
        var estimateId = await InsertEstimateAsync(dbContext, transaction);
        var itemId = await InsertLineItemAsync(dbContext, estimateId, 999);

        var exception = await Assert.ThrowsAsync<SqlException>(() =>
            dbContext.Database.ExecuteSqlAsync($"UPDATE EstimateLineItems SET Quantity = 1000 WHERE Id = {itemId}"));

        Assert.Contains(CheckName, exception.Message, StringComparison.Ordinal);
        Assert.Equal(999, await dbContext.Database.SqlQuery<int>($"SELECT Quantity AS Value FROM EstimateLineItems WHERE Id = {itemId}").SingleAsync());
    }

    private static async Task<AppDbContext> CreateContextAsync()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(await SqlServerTestDatabase.GetConnectionStringAsync())
            .Options;
        return new AppDbContext(options, NoCurrentProvider.Instance);
    }

    /// <summary>
    /// A user, a Provider, a Customer, a Job and its Estimate of their own, all in <paramref name="transaction"/>; the Estimate
    /// number is unique to the test.
    /// </summary>
    private static async Task<Guid> InsertEstimateAsync(AppDbContext plain, IDbContextTransaction transaction)
    {
        var email = $"quantity.{Guid.NewGuid():N}@example.com";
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
        var estimateId = Guid.NewGuid();
        var created = DateOnly.FromDateTime(DateTime.UtcNow);

        // "E-" and 18 characters of a new GUID: the 20-character column, never the number of another test.
        var number = $"E-{Guid.NewGuid():N}"[..20];
        await plain.Database.ExecuteSqlAsync($"""
            INSERT INTO Jobs (Id, ProviderId, CustomerId, Description, Status, CreatedOn, Version)
            VALUES ({jobId}, {provider.Id}, {customer.Id}, 'Fix kitchen sink', 'Active', {created}, 0)
            """);
        await plain.Database.ExecuteSqlAsync($"""
            INSERT INTO Estimates (Id, ProviderId, JobId, Number, Status, CreatedOn, CustomerName, Version, Subtotal, Total)
            VALUES ({estimateId}, {provider.Id}, {jobId}, {number}, 'Draft', {created}, 'Test Customer', 0, 0, 0)
            """);
        return estimateId;
    }

    // Only the quantity can be wrong, so a refusal is the CHECK and not another column.
    private static async Task<Guid> InsertLineItemAsync(AppDbContext dbContext, Guid estimateId, int quantity)
    {
        var itemId = Guid.NewGuid();

        await dbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO EstimateLineItems (Id, EstimateId, Position, Name, UnitPrice, Type, TaxStatus, Quantity)
            VALUES ({itemId}, {estimateId}, 0, 'Valve', 45.00, 'Material', 'Taxable', {quantity})
            """);
        return itemId;
    }

    private static Task<int> CountLineItemsAsync(AppDbContext dbContext, Guid estimateId) =>
        dbContext.Database.SqlQuery<int>($"SELECT COUNT(*) AS Value FROM EstimateLineItems WHERE EstimateId = {estimateId}").SingleAsync();

    private sealed record FixedCurrentProvider(Guid? ProviderId) : ICurrentProvider;
}
