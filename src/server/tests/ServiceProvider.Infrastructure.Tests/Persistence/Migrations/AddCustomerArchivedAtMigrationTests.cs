// The Migrations folder is treated as generated code (.editorconfig), where nullable annotations need this directive.
#nullable enable

using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence.Migrations;

/// <summary>
/// The <c>AddCustomerArchivedAt</c> migration (Story 2.3, Design Note 2.3-T2): a Customer that existed before the column
/// stays active. It runs in a database of its own, so the shared test database stays fully migrated.
/// </summary>
public sealed class AddCustomerArchivedAtMigrationTests
{
    private const string PreviousMigration = "20261116174300_AddCustomerPhoneNumberIndex";

    [Fact]
    public async Task An_existing_Customer_stays_active()
    {
        var connectionString = new SqlConnectionStringBuilder(await SqlServerTestDatabase.GetConnectionStringAsync())
        {
            InitialCatalog = $"migration_{Guid.NewGuid():N}",
        }.ConnectionString;
        var options = new DbContextOptionsBuilder<AppDbContext>().UseSqlServer(connectionString).Options;
        await using var dbContext = new AppDbContext(options, NoCurrentProvider.Instance);

        try
        {
            await dbContext.GetService<IMigrator>().MigrateAsync(PreviousMigration);
            await InsertCustomerAsync(dbContext);

            await dbContext.Database.MigrateAsync();

            var active = await dbContext.Database
                .SqlQuery<int>($"SELECT COUNT(*) AS Value FROM Customers WHERE ArchivedAt IS NULL")
                .SingleAsync();
            Assert.Equal(1, active);
        }
        finally
        {
            await dbContext.Database.EnsureDeletedAsync();
        }
    }

    /// <summary>A user, a Provider and a Customer as the previous schema stores them, inserted with plain SQL.</summary>
    private static async Task InsertCustomerAsync(AppDbContext dbContext)
    {
        var userId = Guid.NewGuid();
        var providerId = Guid.NewGuid();
        var email = $"migration.{Guid.NewGuid():N}@example.com";
        var normalizedEmail = email.ToUpperInvariant();
        var now = DateTimeOffset.UtcNow;

        await dbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO AspNetUsers (Id, UserName, NormalizedUserName, Email, NormalizedEmail, EmailConfirmed,
                PhoneNumberConfirmed, TwoFactorEnabled, LockoutEnabled, AccessFailedCount)
            VALUES ({userId}, {email}, {normalizedEmail}, {email}, {normalizedEmail}, 0, 0, 0, 0, 0);
            INSERT INTO Providers (Id, UserId, TrialStartedAt, TimeZoneId, CreatedAt, BusinessName, Address, Version)
            VALUES ({providerId}, {userId}, {now}, 'America/Chicago', {now}, 'Ace', '12 Main St', 3);
            INSERT INTO Customers (Id, ProviderId, Name, Email, CreatedAt, Version)
            VALUES ({Guid.NewGuid()}, {providerId}, 'Linda Carter', 'linda@example.com', {now}, 2);
            """);
    }
}
