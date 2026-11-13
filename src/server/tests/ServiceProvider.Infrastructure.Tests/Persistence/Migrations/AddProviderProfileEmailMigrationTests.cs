#nullable enable

using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

using ServiceProvider.Application.Providers;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence.Migrations;

/// <summary>
/// The <c>AddProviderProfileEmail</c> migration on data that existed before it (Story 1.7, Design Note 1.7-T4): an
/// existing Provider gets its sign-in email as the profile email, one that does not fit the column stays empty, and
/// <c>Version</c> is not raised. Runs in a database of its own on the test SQL Server container.
/// </summary>
public sealed class AddProviderProfileEmailMigrationTests
{
    private const string PreviousMigration = "20261112175121_AddProviderLogo";

    [Fact]
    public async Task Existing_Providers_get_their_sign_in_email_unless_it_is_over_254_characters_and_keep_their_version()
    {
        var connectionString = new SqlConnectionStringBuilder(await SqlServerTestDatabase.GetConnectionStringAsync())
        {
            InitialCatalog = $"migration_{Guid.NewGuid():N}",
        }.ConnectionString;
        var shortEmail = $"migration.{Guid.NewGuid():N}@example.com";
        var longestFitting = new string('a', 254 - "@example.com".Length) + "@example.com";
        var tooLong = new string('b', 255 - "@example.com".Length) + "@example.com";
        var fits = Guid.NewGuid();
        var atLimit = Guid.NewGuid();
        var over = Guid.NewGuid();

        try
        {
            await using (var dbContext = CreateContext(connectionString, currentProviderId: null))
            {
                await dbContext.GetService<IMigrator>().MigrateAsync(PreviousMigration);
                await InsertProviderAsSqlAsync(dbContext, fits, shortEmail);
                await InsertProviderAsSqlAsync(dbContext, atLimit, longestFitting);
                await InsertProviderAsSqlAsync(dbContext, over, tooLong);

                await dbContext.Database.MigrateAsync();
            }

            await using (var dbContext = CreateContext(connectionString, fits))
            {
                var profile = (await new ProviderReader(dbContext, new FakeFileStorage()).FindAsync(fits, CancellationToken.None))!;
                Assert.Equal(shortEmail, profile.Email);
                Assert.Equal("Ace", profile.BusinessName);
                Assert.Equal(3, profile.Version);

                // The sign-in email is untouched, and the profile email can be saved and cleared on its own.
                var repository = new ProviderRepository(dbContext);
                var provider = (await repository.FindAsync(fits, CancellationToken.None))!;
                provider.UpdateProfile("Ace", ["5552345678"], null, "team@example.com");
                Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
            }

            await using (var dbContext = CreateContext(connectionString, fits))
            {
                var signInEmail = await dbContext.Database
                    .SqlQuery<string>($"SELECT u.Email AS Value FROM AspNetUsers u JOIN Providers p ON p.UserId = u.Id WHERE p.Id = {fits}")
                    .SingleAsync();
                Assert.Equal(shortEmail, signInEmail);

                var repository = new ProviderRepository(dbContext);
                var provider = (await repository.FindAsync(fits, CancellationToken.None))!;
                Assert.Equal("team@example.com", provider.ProfileEmail);
                Assert.Equal(4, provider.Version);
                provider.UpdateProfile("Ace", ["5552345678"], null, null);
                Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
            }

            await using (var dbContext = CreateContext(connectionString, currentProviderId: null))
            {
                var emails = await dbContext.Database
                    .SqlQuery<EmailRow>($"SELECT Id, ProfileEmail, Version FROM Providers")
                    .ToDictionaryAsync(row => row.Id);

                Assert.Null(emails[fits].ProfileEmail);
                Assert.Equal(5, emails[fits].Version);
                Assert.Equal(longestFitting, emails[atLimit].ProfileEmail);
                Assert.Equal(3, emails[atLimit].Version);
                Assert.Null(emails[over].ProfileEmail);
                Assert.Equal(3, emails[over].Version);
            }
        }
        finally
        {
            await using var dbContext = CreateContext(connectionString, currentProviderId: null);
            await dbContext.Database.EnsureDeletedAsync();
        }
    }

    [Fact]
    public async Task The_column_is_a_nullable_nvarchar_254()
    {
        var connectionString = await SqlServerTestDatabase.GetConnectionStringAsync();

        await using var dbContext = CreateContext(connectionString, currentProviderId: null);
        var column = await dbContext.Database
            .SqlQuery<ColumnRow>($"""
                SELECT DATA_TYPE AS DataType, CHARACTER_MAXIMUM_LENGTH AS MaxLength, IS_NULLABLE AS IsNullable
                FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_NAME = 'Providers' AND COLUMN_NAME = 'ProfileEmail'
                """)
            .SingleAsync();

        Assert.Equal(new ColumnRow("nvarchar", 254, "YES"), column);
    }

    /// <summary>A user and a Provider with a saved profile as the previous schema stores them, inserted with plain SQL.</summary>
    private static async Task InsertProviderAsSqlAsync(AppDbContext dbContext, Guid providerId, string email)
    {
        var userId = Guid.NewGuid();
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

    private sealed record EmailRow(Guid Id, string? ProfileEmail, int Version);

    private sealed record ColumnRow(string DataType, int MaxLength, string IsNullable);
}
