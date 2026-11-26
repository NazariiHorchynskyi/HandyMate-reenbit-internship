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
/// The <c>AddJobStatuses</c> migration (Story 3.5, Design Note 3.5-T1a, sections 4 and 4.3): two nullable <c>date</c>
/// columns on the Jobs table and a <c>CHECK</c> on <c>Status</c>. The tests read and write the shared test database, which
/// every migration has been applied to, with plain SQL; they name no migration, so 3.5-T1b only adds it. A Job row that
/// existed before the migration stays Active, because both columns are nullable and every stored status is Active, which
/// the <c>CHECK</c> accepts; that case is not tested, as this database is already fully migrated.
/// </summary>
public sealed class AddJobStatusesMigrationTests
{
    [Fact]
    public async Task CanceledOn_and_PaidOn_are_nullable_date_columns_of_the_Jobs_table()
    {
        await using var dbContext = await CreateContextAsync();

        var columns = await dbContext.Database
            .SqlQuery<ColumnRow>($"""
                SELECT COLUMN_NAME AS Name, DATA_TYPE AS DataType, IS_NULLABLE AS IsNullable, COLUMN_DEFAULT AS DefaultValue
                FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_NAME = 'Jobs' AND COLUMN_NAME IN ('CanceledOn', 'PaidOn')
                ORDER BY COLUMN_NAME
                """)
            .ToListAsync();

        Assert.Equal(
            [
                new ColumnRow("CanceledOn", "date", "YES", null),
                new ColumnRow("PaidOn", "date", "YES", null),
            ],
            columns);
    }

    [Fact]
    public async Task Status_accepts_Active_Completed_and_Canceled_with_their_dates()
    {
        await using var dbContext = await CreateContextAsync();
        var (providerId, customerId) = await InsertCustomerAsync(dbContext);

        await InsertJobAsync(dbContext, providerId, customerId, "Active", canceledOn: null, paidOn: null);
        await InsertJobAsync(dbContext, providerId, customerId, "Completed", canceledOn: null, paidOn: new DateOnly(2026, 11, 26));
        await InsertJobAsync(dbContext, providerId, customerId, "Canceled", canceledOn: new DateOnly(2026, 11, 25), paidOn: null);

        var rows = await dbContext.Database
            .SqlQuery<JobRow>($"""
                SELECT Status, CanceledOn, PaidOn FROM Jobs WHERE ProviderId = {providerId} ORDER BY Status
                """)
            .ToListAsync();
        Assert.Equal(
            [
                new JobRow("Active", null, null),
                new JobRow("Canceled", new DateOnly(2026, 11, 25), null),
                new JobRow("Completed", null, new DateOnly(2026, 11, 26)),
            ],
            rows);
    }

    [Theory]
    [InlineData("Paused")]
    [InlineData("Archived")]
    [InlineData("")]
    public async Task Status_refuses_any_other_value(string status)
    {
        await using var dbContext = await CreateContextAsync();
        var (providerId, customerId) = await InsertCustomerAsync(dbContext);

        await Assert.ThrowsAsync<SqlException>(() => InsertJobWithoutDatesAsync(dbContext, providerId, customerId, status));

        Assert.Equal(0, await dbContext.Database.SqlQuery<int>($"SELECT COUNT(*) AS Value FROM Jobs WHERE ProviderId = {providerId}").SingleAsync());
    }

    [Fact]
    public async Task Status_cannot_be_changed_to_another_value_on_an_existing_Job()
    {
        await using var dbContext = await CreateContextAsync();
        var (providerId, customerId) = await InsertCustomerAsync(dbContext);
        var jobId = await InsertJobWithoutDatesAsync(dbContext, providerId, customerId, "Active");

        await Assert.ThrowsAsync<SqlException>(() =>
            dbContext.Database.ExecuteSqlAsync($"UPDATE Jobs SET Status = 'Paused' WHERE Id = {jobId}"));

        Assert.Equal("Active", await dbContext.Database.SqlQuery<string>($"SELECT Status AS Value FROM Jobs WHERE Id = {jobId}").SingleAsync());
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
        var email = $"statuses.{Guid.NewGuid():N}@example.com";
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

    private static async Task<Guid> InsertJobAsync(
        AppDbContext dbContext, Guid providerId, Guid customerId, string status, DateOnly? canceledOn, DateOnly? paidOn)
    {
        var jobId = Guid.NewGuid();
        var created = new DateOnly(2026, 11, 24);

        await dbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO Jobs (Id, ProviderId, CustomerId, Description, Status, CreatedOn, CanceledOn, PaidOn, Version)
            VALUES ({jobId}, {providerId}, {customerId}, 'Fix kitchen sink', {status}, {created}, {canceledOn}, {paidOn}, 0)
            """);
        return jobId;
    }

    // Only the Status can be wrong, so a refusal is the CHECK and not a missing column.
    private static async Task<Guid> InsertJobWithoutDatesAsync(AppDbContext dbContext, Guid providerId, Guid customerId, string status)
    {
        var jobId = Guid.NewGuid();
        var created = new DateOnly(2026, 11, 24);

        await dbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO Jobs (Id, ProviderId, CustomerId, Description, Status, CreatedOn, Version)
            VALUES ({jobId}, {providerId}, {customerId}, 'Fix kitchen sink', {status}, {created}, 0)
            """);
        return jobId;
    }

    private sealed record FixedCurrentProvider(Guid? ProviderId) : ICurrentProvider;

    private sealed record ColumnRow(string Name, string DataType, string IsNullable, string? DefaultValue);

    private sealed record JobRow(string Status, DateOnly? CanceledOn, DateOnly? PaidOn);
}