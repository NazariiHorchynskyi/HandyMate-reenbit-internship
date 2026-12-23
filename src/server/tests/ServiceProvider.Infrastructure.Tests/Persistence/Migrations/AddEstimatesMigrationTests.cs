// The Migrations folder is treated as generated code (.editorconfig), where nullable annotations need this directive.
#nullable enable

using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Infrastructure.Identity;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence.Migrations;

/// <summary>
/// The <c>AddEstimates</c> migration (Story 4.1, Design Note 4.1-T1, sections 2 and 4): <c>Providers.LastEstimateNumber</c>,
/// the <c>Estimates</c> table with its unique indexes, <c>CHECK</c> on <c>Status</c> and the <c>Restrict</c> key to the Job,
/// and the <c>EstimateLineItems</c> table. The tests read and write the shared test database, which every migration has
/// been applied to, with plain SQL; they name no migration.
/// </summary>
public sealed class AddEstimatesMigrationTests
{
    [Fact]
    public async Task LastEstimateNumber_is_a_required_int_column_of_the_Providers_table_that_starts_at_0()
    {
        await using var dbContext = await CreateContextAsync();

        var column = await dbContext.Database
            .SqlQuery<ColumnRow>($"""
                SELECT COLUMN_NAME AS Name, DATA_TYPE AS DataType, IS_NULLABLE AS IsNullable, COLUMN_DEFAULT AS DefaultValue
                FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_NAME = 'Providers' AND COLUMN_NAME = 'LastEstimateNumber'
                """)
            .SingleAsync();

        Assert.Equal(new ColumnRow("LastEstimateNumber", "int", "NO", "((0))"), column);
        var (providerId, _) = await InsertCustomerAsync(dbContext);
        Assert.Equal(0, await dbContext.Database.SqlQuery<int>($"SELECT LastEstimateNumber AS Value FROM Providers WHERE Id = {providerId}").SingleAsync());
    }

    [Fact]
    public async Task The_Estimates_table_has_the_agreed_columns()
    {
        await using var dbContext = await CreateContextAsync();

        var columns = await dbContext.Database
            .SqlQuery<ColumnRow>($"""
                SELECT COLUMN_NAME AS Name, DATA_TYPE AS DataType, IS_NULLABLE AS IsNullable, COLUMN_DEFAULT AS DefaultValue
                FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_NAME = 'Estimates'
                ORDER BY COLUMN_NAME
                """)
            .ToListAsync();

        Assert.Equal(
            [
                new ColumnRow("Address", "nvarchar", "YES", null),
                new ColumnRow("ApprovedOn", "date", "YES", null),
                new ColumnRow("CreatedOn", "date", "NO", null),
                new ColumnRow("CustomerComment", "nvarchar", "YES", null),
                new ColumnRow("CustomerName", "nvarchar", "YES", null),
                new ColumnRow("CustomerPhone", "varchar", "YES", null),
                new ColumnRow("Id", "uniqueidentifier", "NO", null),
                new ColumnRow("JobId", "uniqueidentifier", "NO", null),
                new ColumnRow("JobTitle", "nvarchar", "YES", null),
                new ColumnRow("LinkExpiresAt", "datetimeoffset", "YES", null),
                new ColumnRow("LinkToken", "varchar", "YES", null),
                new ColumnRow("NotApprovedOn", "date", "YES", null),
                new ColumnRow("Number", "varchar", "NO", null),
                new ColumnRow("ProviderId", "uniqueidentifier", "NO", null),
                new ColumnRow("Status", "nvarchar", "NO", null),
                new ColumnRow("Subtotal", "decimal", "NO", null),
                new ColumnRow("Tax", "decimal", "YES", null),
                new ColumnRow("TaxName", "nvarchar", "YES", null),
                new ColumnRow("TaxRate", "decimal", "YES", null),
                new ColumnRow("Total", "decimal", "NO", null),
                new ColumnRow("Version", "int", "NO", "((0))"),
            ],
            columns);
    }

    [Fact]
    public async Task The_EstimateLineItems_table_has_the_agreed_columns_with_a_price_of_decimal_18_2()
    {
        await using var dbContext = await CreateContextAsync();

        var columns = await dbContext.Database
            .SqlQuery<ColumnRow>($"""
                SELECT COLUMN_NAME AS Name, DATA_TYPE AS DataType, IS_NULLABLE AS IsNullable, COLUMN_DEFAULT AS DefaultValue
                FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_NAME = 'EstimateLineItems'
                ORDER BY COLUMN_NAME
                """)
            .ToListAsync();

        Assert.Equal(
            [
                new ColumnRow("EstimateId", "uniqueidentifier", "NO", null),
                new ColumnRow("Id", "uniqueidentifier", "NO", null),
                new ColumnRow("Name", "nvarchar", "NO", null),
                new ColumnRow("Position", "int", "NO", null),
                new ColumnRow("Quantity", "int", "NO", null),
                new ColumnRow("TaxStatus", "nvarchar", "NO", null),
                new ColumnRow("Type", "nvarchar", "NO", null),
                new ColumnRow("UnitPrice", "decimal", "NO", null),
            ],
            columns);
        var price = await dbContext.Database
            .SqlQuery<int>($"""
                SELECT CAST(NUMERIC_PRECISION AS int) * 100 + CAST(NUMERIC_SCALE AS int) AS Value
                FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_NAME = 'EstimateLineItems' AND COLUMN_NAME = 'UnitPrice'
                """)
            .SingleAsync();
        Assert.Equal(1802, price);
    }

    [Fact]
    public async Task Status_accepts_the_four_statuses_and_refuses_any_other()
    {
        await using var dbContext = await CreateContextAsync();

        foreach (var status in new[] { "Draft", "Approved", "NotApproved", "Canceled" })
        {
            var (providerId, jobId) = await InsertJobAsync(dbContext);
            await InsertEstimateAsync(dbContext, providerId, jobId, "E-0001", status);
        }

        var (otherProviderId, otherJobId) = await InsertJobAsync(dbContext);
        await Assert.ThrowsAsync<SqlException>(() => InsertEstimateAsync(dbContext, otherProviderId, otherJobId, "E-0001", "Sent"));
        Assert.Equal(0, await CountEstimatesAsync(dbContext, otherProviderId));
    }

    [Fact]
    public async Task A_Job_can_have_only_one_Estimate()
    {
        await using var dbContext = await CreateContextAsync();
        var (providerId, jobId) = await InsertJobAsync(dbContext);
        await InsertEstimateAsync(dbContext, providerId, jobId, "E-0001", "Draft");

        var exception = await Assert.ThrowsAsync<SqlException>(() => InsertEstimateAsync(dbContext, providerId, jobId, "E-0002", "Draft"));

        Assert.Contains("IX_Estimates_JobId", exception.Message, StringComparison.Ordinal);
        Assert.Equal(1, await CountEstimatesAsync(dbContext, providerId));
    }

    [Fact]
    public async Task A_number_is_unique_for_a_Provider_but_can_repeat_for_another()
    {
        await using var dbContext = await CreateContextAsync();
        var (providerId, jobId) = await InsertJobAsync(dbContext);
        var secondJobId = await InsertJobForAsync(dbContext, providerId, await FirstCustomerOfAsync(dbContext, providerId));
        await InsertEstimateAsync(dbContext, providerId, jobId, "E-0001", "Draft");

        var exception = await Assert.ThrowsAsync<SqlException>(() => InsertEstimateAsync(dbContext, providerId, secondJobId, "E-0001", "Draft"));

        Assert.Contains("IX_Estimates_ProviderId_Number", exception.Message, StringComparison.Ordinal);
        var (otherProviderId, otherJobId) = await InsertJobAsync(dbContext);
        await InsertEstimateAsync(dbContext, otherProviderId, otherJobId, "E-0001", "Draft");
    }

    [Fact]
    public async Task A_Job_with_an_Estimate_cannot_be_deleted()
    {
        await using var dbContext = await CreateContextAsync();
        var (providerId, jobId) = await InsertJobAsync(dbContext);
        await InsertEstimateAsync(dbContext, providerId, jobId, "E-0001", "Draft");

        await Assert.ThrowsAsync<SqlException>(() => dbContext.Database.ExecuteSqlAsync($"DELETE FROM Jobs WHERE Id = {jobId}"));

        Assert.Equal(1, await dbContext.Database.SqlQuery<int>($"SELECT COUNT(*) AS Value FROM Jobs WHERE Id = {jobId}").SingleAsync());
    }

    [Fact]
    public async Task Deleting_an_Estimate_deletes_its_Line_items()
    {
        await using var dbContext = await CreateContextAsync();
        var (providerId, jobId) = await InsertJobAsync(dbContext);
        var estimateId = await InsertEstimateAsync(dbContext, providerId, jobId, "E-0001", "Draft");
        await dbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO EstimateLineItems (Id, EstimateId, Position, Name, UnitPrice, Type, TaxStatus, Quantity)
            VALUES ({Guid.NewGuid()}, {estimateId}, 0, 'Valve', 45.00, 'Material', 'Taxable', 2)
            """);

        await dbContext.Database.ExecuteSqlAsync($"DELETE FROM Estimates WHERE Id = {estimateId}");

        Assert.Equal(0, await dbContext.Database.SqlQuery<int>($"SELECT COUNT(*) AS Value FROM EstimateLineItems WHERE EstimateId = {estimateId}").SingleAsync());
    }

    private static async Task<AppDbContext> CreateContextAsync()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(await SqlServerTestDatabase.GetConnectionStringAsync())
            .Options;
        return new AppDbContext(options, NoCurrentProvider.Instance);
    }

    /// <summary>A user, a Provider and a Customer of its own; the database is shared, so the rows are unique to the test.</summary>
    private static async Task<(Guid ProviderId, Guid CustomerId)> InsertCustomerAsync(AppDbContext plain)
    {
        var email = $"estimates.{Guid.NewGuid():N}@example.com";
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

        // Customers are Provider-owned, so they are written through a context that knows the current Provider.
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(await SqlServerTestDatabase.GetConnectionStringAsync())
            .Options;
        await using var owned = new AppDbContext(options, new FixedCurrentProvider(provider.Id));
        var customer = Customer.Create(provider.Id, DateTimeOffset.UtcNow, "Test Customer", "test.customer@example.com", [], [], null, null, null);
        owned.Customers.Add(customer);
        await owned.SaveChangesAsync();
        return (provider.Id, customer.Id);
    }

    private static async Task<(Guid ProviderId, Guid JobId)> InsertJobAsync(AppDbContext dbContext)
    {
        var (providerId, customerId) = await InsertCustomerAsync(dbContext);
        return (providerId, await InsertJobForAsync(dbContext, providerId, customerId));
    }

    private static async Task<Guid> InsertJobForAsync(AppDbContext dbContext, Guid providerId, Guid customerId)
    {
        var jobId = Guid.NewGuid();
        var created = new DateOnly(2026, 12, 1);

        await dbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO Jobs (Id, ProviderId, CustomerId, Description, Status, CreatedOn, Version)
            VALUES ({jobId}, {providerId}, {customerId}, 'Fix kitchen sink', 'Active', {created}, 0)
            """);
        return jobId;
    }

    private static Task<Guid> FirstCustomerOfAsync(AppDbContext dbContext, Guid providerId) =>
        dbContext.Database.SqlQuery<Guid>($"SELECT TOP(1) Id AS Value FROM Customers WHERE ProviderId = {providerId}").SingleAsync();

    private static async Task<Guid> InsertEstimateAsync(AppDbContext dbContext, Guid providerId, Guid jobId, string number, string status)
    {
        var estimateId = Guid.NewGuid();
        var created = new DateOnly(2026, 12, 1);

        await dbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO Estimates (Id, ProviderId, JobId, Number, Status, CreatedOn, CustomerName, Version, Subtotal, Total)
            VALUES ({estimateId}, {providerId}, {jobId}, {number}, {status}, {created}, 'Test Customer', 0, 0, 0)
            """);
        return estimateId;
    }

    private static Task<int> CountEstimatesAsync(AppDbContext dbContext, Guid providerId) =>
        dbContext.Database.SqlQuery<int>($"SELECT COUNT(*) AS Value FROM Estimates WHERE ProviderId = {providerId}").SingleAsync();

    private sealed record FixedCurrentProvider(Guid? ProviderId) : ICurrentProvider;

    private sealed record ColumnRow(string Name, string DataType, string IsNullable, string? DefaultValue);
}