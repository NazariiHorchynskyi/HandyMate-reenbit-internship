using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

using ServiceProvider.Application.Providers;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence.Migrations;

/// <summary>
/// The <c>AddCompanyProfile</c> migration on data that existed before it (Design Note 1.5-T1, risk 2): staging already
/// has Providers. Runs in a database of its own on the test SQL Server container, so the shared test database stays
/// fully migrated.
/// </summary>
public sealed class AddCompanyProfileMigrationTests
{
    private const string PreviousMigration = "20261110114101_AddDataProtectionKeys";

    [Fact]
    public async Task An_existing_Provider_becomes_an_empty_profile_and_can_then_save_phones_in_order_and_an_address()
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

            await using (var dbContext = CreateContext(connectionString, providerId))
            {
                var profile = (await new ProviderReader(dbContext, new FakeFileStorage()).FindAsync(providerId, CancellationToken.None))!;

                Assert.Equal("America/Chicago", profile.TimeZoneId);
                Assert.Null(profile.BusinessName);
                Assert.Empty(profile.Phones);
                Assert.Null(profile.Address);
                Assert.Equal(0, profile.Version);
                Assert.False(profile.ReadyToSend);

                var repository = new ProviderRepository(dbContext);
                var provider = (await repository.FindAsync(providerId, CancellationToken.None))!;
                provider.UpdateProfile("Ace", ["5559998888", "5552345678"], "  12  Main St, Apt 4 ", null);
                Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
            }

            await using (var dbContext = CreateContext(connectionString, providerId))
            {
                var positions = await dbContext.Database
                    .SqlQuery<PhoneRow>($"SELECT Position, Number FROM ProviderPhones WHERE ProviderId = {providerId}")
                    .OrderBy(row => row.Position)
                    .ToListAsync();

                Assert.Equal([new PhoneRow(0, "5559998888"), new PhoneRow(1, "5552345678")], positions);

                var address = await dbContext.Database
                    .SqlQuery<string>($"SELECT Address AS Value FROM Providers WHERE Id = {providerId}")
                    .SingleAsync();
                Assert.Equal("12 Main St, Apt 4", address);
            }
        }
        finally
        {
            await using var dbContext = CreateContext(connectionString, currentProviderId: null);
            await dbContext.Database.EnsureDeletedAsync();
        }
    }

    /// <summary>A user and a Provider as the previous schema stores them, inserted with plain SQL.</summary>
    private static async Task InsertProviderAsSqlAsync(AppDbContext dbContext, Guid userId, Guid providerId)
    {
        var email = $"migration.{Guid.NewGuid():N}@example.com";
        var normalizedEmail = email.ToUpperInvariant();
        var now = DateTimeOffset.UtcNow;

        await dbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO AspNetUsers (Id, UserName, NormalizedUserName, Email, NormalizedEmail, EmailConfirmed,
                PhoneNumberConfirmed, TwoFactorEnabled, LockoutEnabled, AccessFailedCount)
            VALUES ({userId}, {email}, {normalizedEmail}, {email}, {normalizedEmail}, 0, 0, 0, 0, 0);
            INSERT INTO Providers (Id, UserId, TrialStartedAt, TimeZoneId, CreatedAt)
            VALUES ({providerId}, {userId}, {now}, 'America/Chicago', {now});
            """);
    }

    private static AppDbContext CreateContext(string connectionString, Guid? currentProviderId)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>().UseSqlServer(connectionString).Options;
        ICurrentProvider currentProvider = currentProviderId is { } id ? new FixedCurrentProvider(id) : NoCurrentProvider.Instance;
        return new AppDbContext(options, currentProvider);
    }

    private sealed record FixedCurrentProvider(Guid? ProviderId) : ICurrentProvider;

    private sealed record PhoneRow(int Position, string Number);
}
