using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

using ServiceProvider.Application.Providers;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence.Migrations;

/// <summary>
/// The <c>AddProviderLogo</c> migration on data that existed before it (Story 1.7): staging already has Providers with a
/// profile, and they must come out of it without a logo and otherwise unchanged. Runs in a database of its own on the
/// test SQL Server container, so the shared test database stays fully migrated.
/// </summary>
public sealed class AddProviderLogoMigrationTests
{
    private const string PreviousMigration = "20261111122500_AddCompanyProfile";

    [Fact]
    public async Task An_existing_Provider_keeps_its_profile_gets_no_logo_and_can_then_save_and_remove_one()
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
                Assert.Equal(3, profile.Version);
                Assert.Null(profile.LogoUrl);

                var repository = new ProviderRepository(dbContext);
                var provider = (await repository.FindAsync(providerId, CancellationToken.None))!;
                Assert.Null(provider.LogoBlobName);
                provider.SetLogo($"{providerId}/{Guid.NewGuid()}.png");
                Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
            }

            string blobName;
            await using (var dbContext = CreateContext(connectionString, providerId))
            {
                blobName = await dbContext.Database
                    .SqlQuery<string>($"SELECT LogoBlobName AS Value FROM Providers WHERE Id = {providerId}")
                    .SingleAsync();
                Assert.StartsWith($"{providerId}/", blobName, StringComparison.OrdinalIgnoreCase);

                var profile = (await new ProviderReader(dbContext, fileStorage).FindAsync(providerId, CancellationToken.None))!;
                Assert.Equal($"{FakeFileStorage.LinkPrefix}logos/{blobName}?sig=fake", profile.LogoUrl);
                Assert.Equal(4, profile.Version);

                var repository = new ProviderRepository(dbContext);
                var provider = (await repository.FindAsync(providerId, CancellationToken.None))!;
                provider.RemoveLogo();
                Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
            }

            await using (var dbContext = CreateContext(connectionString, providerId))
            {
                var withoutLogo = await dbContext.Database
                    .SqlQuery<int>($"SELECT COUNT(*) AS Value FROM Providers WHERE Id = {providerId} AND LogoBlobName IS NULL")
                    .SingleAsync();
                Assert.Equal(1, withoutLogo);
            }
        }
        finally
        {
            await using var dbContext = CreateContext(connectionString, currentProviderId: null);
            await dbContext.Database.EnsureDeletedAsync();
        }
    }

    [Fact]
    public async Task The_column_is_a_nullable_nvarchar_200()
    {
        var connectionString = await SqlServerTestDatabase.GetConnectionStringAsync();

        await using var dbContext = CreateContext(connectionString, currentProviderId: null);
        var column = await dbContext.Database
            .SqlQuery<ColumnRow>($"""
                SELECT DATA_TYPE AS DataType, CHARACTER_MAXIMUM_LENGTH AS MaxLength, IS_NULLABLE AS IsNullable
                FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_NAME = 'Providers' AND COLUMN_NAME = 'LogoBlobName'
                """)
            .SingleAsync();

        Assert.Equal(new ColumnRow("nvarchar", 200, "YES"), column);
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

    private sealed record ColumnRow(string DataType, int MaxLength, string IsNullable);
}
