// The Migrations folder is treated as generated code (.editorconfig), where nullable annotations need this directive.
#nullable enable

using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence.Migrations;

/// <summary>
/// The <c>AddTaxSettings</c> migration on data that existed before it (Story 1.8): staging already has Providers, and
/// they must come out of it with no tax (rate 0, no name) and otherwise unchanged. The migration test runs in a database
/// of its own on the test SQL Server container, so the shared test database stays fully migrated; the other two tests use
/// the shared test database, the read-back test with a user and a Provider of its own.
/// </summary>
public sealed class AddTaxSettingsMigrationTests
{
    private const string PreviousMigration = "20261113132338_AddProviderProfileEmail";

    [Fact]
    public async Task An_existing_Provider_keeps_its_profile_gets_no_tax_and_can_then_save_one()
    {
        var connectionString = new SqlConnectionStringBuilder(await SqlServerTestDatabase.GetConnectionStringAsync())
        {
            InitialCatalog = $"migration_{Guid.NewGuid():N}",
        }.ConnectionString;
        var userId = Guid.NewGuid();
        var providerId = Guid.NewGuid();
        var fileStorage = new FakeFileStorage();

        try
        {
            await using (var dbContext = CreateContext(connectionString, currentProviderId: null))
            {
                await dbContext.GetService<IMigrator>().MigrateAsync(PreviousMigration);
                await InsertProviderAsSqlAsync(dbContext, userId, providerId);

                await dbContext.Database.MigrateAsync();
            }

            await using (var dbContext = CreateContext(connectionString, providerId))
            {
                var profile = (await new ProviderReader(dbContext, fileStorage).FindAsync(providerId, CancellationToken.None))!;

                Assert.Equal("Ace", profile.BusinessName);
                Assert.Equal(["5552345678"], profile.Phones);
                Assert.Equal("12 Main St", profile.Address);
                Assert.Equal(3, profile.Version);
                Assert.Null(profile.TaxName);
                Assert.Equal(0m, profile.TaxRate);

                var repository = new ProviderRepository(dbContext);
                var provider = (await repository.FindAsync(providerId, CancellationToken.None))!;
                Assert.Equal(TaxSettings.None, provider.TaxSettings);
                provider.UpdateTaxAndTimeZone(TaxSettings.Create("Sales tax", 8.875m), "America/Denver");
                Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
            }

            await using (var dbContext = CreateContext(connectionString, providerId))
            {
                var row = await dbContext.Database
                    .SqlQuery<TaxRow>($"SELECT TaxName, TaxRate, TimeZoneId, Version FROM Providers WHERE Id = {providerId}")
                    .SingleAsync();
                Assert.Equal(new TaxRow("Sales tax", 8.875m, "America/Denver", 4), row);

                var profile = (await new ProviderReader(dbContext, fileStorage).FindAsync(providerId, CancellationToken.None))!;
                Assert.Equal("Sales tax", profile.TaxName);
                Assert.Equal("8.875", profile.TaxRate.ToString(System.Globalization.CultureInfo.InvariantCulture));
                Assert.Equal("America/Denver", profile.TimeZoneId);
                Assert.Equal(4, profile.Version);

                // Back to no tax: the name is cleared in the database too.
                var repository = new ProviderRepository(dbContext);
                var provider = (await repository.FindAsync(providerId, CancellationToken.None))!;
                provider.UpdateTaxAndTimeZone(TaxSettings.Create("Sales tax", 0m), "America/Denver");
                Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
            }

            await using (var dbContext = CreateContext(connectionString, providerId))
            {
                var noTax = await dbContext.Database
                    .SqlQuery<int>($"SELECT COUNT(*) AS Value FROM Providers WHERE Id = {providerId} AND TaxName IS NULL AND TaxRate = 0")
                    .SingleAsync();
                Assert.Equal(1, noTax);
            }
        }
        finally
        {
            await using var dbContext = CreateContext(connectionString, currentProviderId: null);
            await dbContext.Database.EnsureDeletedAsync();
        }
    }

    [Fact]
    public async Task A_rate_with_fewer_decimal_places_is_read_back_without_trailing_zeros()
    {
        var connectionString = await SqlServerTestDatabase.GetConnectionStringAsync();
        var userId = Guid.NewGuid();
        var providerId = Guid.NewGuid();

        await using (var dbContext = CreateContext(connectionString, currentProviderId: null))
        {
            await InsertProviderAsSqlAsync(dbContext, userId, providerId);
            await dbContext.Database.ExecuteSqlAsync(
                $"UPDATE Providers SET TaxName = 'Sales tax', TaxRate = 8.5 WHERE Id = {providerId}");
        }

        await using (var dbContext = CreateContext(connectionString, providerId))
        {
            var profile = (await new ProviderReader(dbContext, new FakeFileStorage()).FindAsync(providerId, CancellationToken.None))!;

            Assert.Equal("8.5", profile.TaxRate.ToString(System.Globalization.CultureInfo.InvariantCulture));
        }
    }

    [Fact]
    public async Task The_columns_are_a_nullable_nvarchar_30_and_a_decimal_6_3_with_default_0()
    {
        var connectionString = await SqlServerTestDatabase.GetConnectionStringAsync();

        await using var dbContext = CreateContext(connectionString, currentProviderId: null);
        var columns = await dbContext.Database
            .SqlQuery<ColumnRow>($"""
                SELECT COLUMN_NAME AS Name, DATA_TYPE AS DataType, CHARACTER_MAXIMUM_LENGTH AS MaxLength,
                    CAST(NUMERIC_PRECISION AS int) AS Precision, NUMERIC_SCALE AS Scale, IS_NULLABLE AS IsNullable,
                    COLUMN_DEFAULT AS DefaultValue
                FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_NAME = 'Providers' AND COLUMN_NAME IN ('TaxName', 'TaxRate')
                ORDER BY COLUMN_NAME
                """)
            .ToListAsync();

        Assert.Equal(2, columns.Count);
        Assert.Equal(new ColumnRow("TaxName", "nvarchar", 30, null, null, "YES", null), columns[0]);
        Assert.Null(columns[0].DefaultValue);
        Assert.Equal(new ColumnRow("TaxRate", "decimal", null, 6, 3, "NO", "((0.0))"), columns[1]);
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

    private sealed record TaxRow(string TaxName, decimal TaxRate, string TimeZoneId, int Version);

    private sealed record ColumnRow(
        string Name,
        string DataType,
        int? MaxLength,
        int? Precision,
        int? Scale,
        string IsNullable,
        string? DefaultValue);
}