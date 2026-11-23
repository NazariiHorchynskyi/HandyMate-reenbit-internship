// The Migrations folder is treated as generated code (.editorconfig), where nullable annotations need this directive.
#nullable enable

using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence.Migrations;

/// <summary>
/// The <c>AddCustomers</c> migration (Story 2.1, Design Note 2.1-T2): new tables only, so a Provider that existed before
/// it keeps its profile and can then save a Customer. The migration test runs in a database of its own on the test SQL
/// Server container, so the shared test database stays fully migrated; the schema tests read the shared one.
/// </summary>
public sealed class AddCustomersMigrationTests
{
    private const string PreviousMigration = "20261113171320_AddTaxSettings";

    [Fact]
    public async Task An_existing_Provider_keeps_its_profile_and_can_then_save_a_Customer()
    {
        var connectionString = new SqlConnectionStringBuilder(await SqlServerTestDatabase.GetConnectionStringAsync())
        {
            InitialCatalog = $"migration_{Guid.NewGuid():N}",
        }.ConnectionString;
        var userId = Guid.NewGuid();
        var providerId = Guid.NewGuid();

        try
        {
            await using (var dbContext = CreateContext(connectionString, currentProviderId: null))
            {
                await dbContext.GetService<IMigrator>().MigrateAsync(PreviousMigration);
                await InsertProviderAsSqlAsync(dbContext, userId, providerId);

                await dbContext.Database.MigrateAsync();
            }

            var customer = Customer.Create(
                providerId,
                new DateTimeOffset(2026, 11, 16, 12, 0, 0, TimeSpan.Zero),
                "José García",
                "jose@example.com",
                ["5552345678"],
                [new CustomerAddressInput("12 Main St, Apt #4", CustomerAddressLabel.Home)],
                null,
                null,
                "Gate code 1234");
            await using (var dbContext = CreateContext(connectionString, providerId))
            {
                var profile = (await new ProviderReader(dbContext, new FakeFileStorage()).FindAsync(providerId, CancellationToken.None))!;
                Assert.Equal("Ace", profile.BusinessName);
                Assert.Equal(3, profile.Version);

                var repository = new CustomerRepository(dbContext);
                repository.Add(customer);
                Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
            }

            await using (var dbContext = CreateContext(connectionString, providerId))
            {
                var card = (await new CustomerReader(dbContext).FindAsync(customer.Id, CancellationToken.None))!;
                Assert.Equal("José García", card.Name);
                Assert.Equal(["5552345678"], card.Phones);
                Assert.Equal("12 Main St, Apt #4", Assert.Single(card.Addresses).Text);
                Assert.Equal("Gate code 1234", card.PrivateNotes);
                Assert.Equal(0, card.Version);
            }
        }
        finally
        {
            await using var dbContext = CreateContext(connectionString, currentProviderId: null);
            await dbContext.Database.EnsureDeletedAsync();
        }
    }

    [Fact]
    public async Task The_tables_have_the_columns_of_the_Design_Note()
    {
        await using var dbContext = CreateContext(await SqlServerTestDatabase.GetConnectionStringAsync(), currentProviderId: null);
        var columns = await dbContext.Database
            .SqlQuery<ColumnRow>($"""
                SELECT TABLE_NAME AS TableName, COLUMN_NAME AS Name, DATA_TYPE AS DataType,
                    CHARACTER_MAXIMUM_LENGTH AS MaxLength, IS_NULLABLE AS IsNullable, COLUMN_DEFAULT AS DefaultValue
                FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_NAME IN ('Customers', 'CustomerPhones', 'CustomerAddresses')
                ORDER BY TABLE_NAME, COLUMN_NAME
                """)
            .ToListAsync();

        Assert.Equal(
            [
                new ColumnRow("CustomerAddresses", "CustomerId", "uniqueidentifier", null, "NO", null),
                new ColumnRow("CustomerAddresses", "Label", "nvarchar", 10, "NO", null),
                new ColumnRow("CustomerAddresses", "OtherLabel", "nvarchar", 20, "YES", null),
                new ColumnRow("CustomerAddresses", "Position", "int", null, "NO", null),
                new ColumnRow("CustomerAddresses", "Text", "nvarchar", 250, "NO", null),
                new ColumnRow("CustomerPhones", "CustomerId", "uniqueidentifier", null, "NO", null),
                new ColumnRow("CustomerPhones", "Number", "varchar", 10, "NO", null),
                new ColumnRow("CustomerPhones", "Position", "int", null, "NO", null),
                new ColumnRow("Customers", "ArchivedAt", "datetimeoffset", null, "YES", null),
                new ColumnRow("Customers", "CreatedAt", "datetimeoffset", null, "NO", null),
                new ColumnRow("Customers", "Email", "nvarchar", 254, "NO", null),
                new ColumnRow("Customers", "Id", "uniqueidentifier", null, "NO", null),
                new ColumnRow("Customers", "Name", "nvarchar", 100, "NO", null),
                new ColumnRow("Customers", "OnSiteContactName", "nvarchar", 100, "YES", null),
                new ColumnRow("Customers", "OnSiteContactPhone", "varchar", 10, "YES", null),
                new ColumnRow("Customers", "PrivateNotes", "nvarchar", 1000, "YES", null),
                new ColumnRow("Customers", "ProviderId", "uniqueidentifier", null, "NO", null),
                new ColumnRow("Customers", "Version", "int", null, "NO", "((0))"),
            ],
            columns);
    }

    [Fact]
    public async Task The_foreign_keys_cascade_from_Providers_to_Customers_and_from_Customers_to_their_rows()
    {
        await using var dbContext = CreateContext(await SqlServerTestDatabase.GetConnectionStringAsync(), currentProviderId: null);
        var keys = await dbContext.Database
            .SqlQuery<ForeignKeyRow>($"""
                SELECT OBJECT_NAME(parent_object_id) AS TableName, OBJECT_NAME(referenced_object_id) AS ReferencedTable,
                    delete_referential_action_desc AS OnDelete
                FROM sys.foreign_keys
                WHERE OBJECT_NAME(parent_object_id) IN ('Customers', 'CustomerPhones', 'CustomerAddresses')
                ORDER BY TableName
                """)
            .ToListAsync();

        Assert.Equal(
            [
                new ForeignKeyRow("CustomerAddresses", "Customers", "CASCADE"),
                new ForeignKeyRow("CustomerPhones", "Customers", "CASCADE"),
                new ForeignKeyRow("Customers", "Providers", "CASCADE"),
            ],
            keys);
    }

    /// <summary>A user and a Provider with a saved profile as the previous schema stores them, inserted with plain SQL.</summary>
    private static async Task InsertProviderAsSqlAsync(AppDbContext dbContext, Guid userId, Guid providerId)
    {
        var email = $"migration.{Guid.NewGuid():N}@example.com";
        var normalizedEmail = email.ToUpperInvariant();
        var now = DateTimeOffset.UtcNow;

        await dbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO AspNetUsers (Id, UserName, NormalizedUserName, Email, NormalizedEmail, EmailConfirmed,
                PhoneNumberConfirmed, TwoFactorEnabled, LockoutEnabled, AccessFailedCount)
            VALUES ({userId}, {email}, {normalizedEmail}, {email}, {normalizedEmail}, 0, 0, 0, 0, 0);
            INSERT INTO Providers (Id, UserId, TrialStartedAt, TimeZoneId, CreatedAt, BusinessName, Address, Version)
            VALUES ({providerId}, {userId}, {now}, 'America/Chicago', {now}, 'Ace', '12 Main St', 3);
            INSERT INTO ProviderPhones (ProviderId, Position, Number) VALUES ({providerId}, 0, '5552345678');
            """);
    }

    private static AppDbContext CreateContext(string connectionString, Guid? currentProviderId)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>().UseSqlServer(connectionString).Options;
        ICurrentProvider currentProvider = currentProviderId is { } id ? new FixedCurrentProvider(id) : NoCurrentProvider.Instance;
        return new AppDbContext(options, currentProvider);
    }

    private sealed record FixedCurrentProvider(Guid? ProviderId) : ICurrentProvider;

    private sealed record ColumnRow(string TableName, string Name, string DataType, int? MaxLength, string IsNullable, string? DefaultValue);

    private sealed record ForeignKeyRow(string TableName, string ReferencedTable, string OnDelete);
}