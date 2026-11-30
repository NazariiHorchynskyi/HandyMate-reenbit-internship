using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Infrastructure.Identity;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// <see cref="ProviderReader.FindTimeZoneAsync"/> on the test SQL Server container (<see cref="SqlServerTestDatabase"/>),
/// Design Note 3.3-T2c: the current Provider's own time zone, and nothing for an unknown or another Provider's id. The
/// profile reads (<see cref="ProviderReader.FindAsync"/>) are in <see cref="ProviderRepositoryTests"/>.
/// </summary>
/// <remarks>Every test seeds Providers of its own, so tests share the database.</remarks>
public sealed class ProviderReaderTests
{
    [Fact]
    public async Task The_current_Provider_gets_its_own_time_zone()
    {
        var provider = await SeedProviderAsync("America/Los_Angeles");

        Assert.Equal("America/Los_Angeles", await FindTimeZoneAsync(provider.Id, currentProviderId: provider.Id));
    }

    [Fact]
    public async Task An_unknown_id_gives_null()
    {
        var provider = await SeedProviderAsync("America/Chicago");

        Assert.Null(await FindTimeZoneAsync(Guid.NewGuid(), currentProviderId: provider.Id));
    }

    [Fact]
    public async Task Another_Providers_id_gives_null()
    {
        var current = await SeedProviderAsync("America/Chicago");
        var other = await SeedProviderAsync("America/New_York");

        Assert.Null(await FindTimeZoneAsync(other.Id, currentProviderId: current.Id));
    }

    private static async Task<string?> FindTimeZoneAsync(Guid providerId, Guid? currentProviderId)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId);
        var reader = new ProviderReader(dbContext, new FakeFileStorage());
        return await reader.FindTimeZoneAsync(providerId, CancellationToken.None);
    }

    private static async Task<AppDbContext> CreateContextAsync(Guid? currentProviderId)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(await SqlServerTestDatabase.GetConnectionStringAsync())
            .Options;
        ICurrentProvider currentProvider = currentProviderId is { } id
            ? new FixedCurrentProvider(id)
            : NoCurrentProvider.Instance;
        return new AppDbContext(options, currentProvider);
    }

    /// <summary>
    /// A new user with a Provider in <paramref name="timeZoneId"/>. The database is shared, so the rows are unique to the
    /// test.
    /// </summary>
    private static async Task<Provider> SeedProviderAsync(string timeZoneId)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        var email = $"provider-reader.{Guid.NewGuid():N}@example.com";
        var user = new ApplicationUser
        {
            UserName = email,
            NormalizedUserName = email.ToUpperInvariant(),
            Email = email,
            NormalizedEmail = email.ToUpperInvariant(),
        };
        var provider = Provider.Create(user.Id, DateTimeOffset.UtcNow, timeZoneId);
        dbContext.Users.Add(user);
        dbContext.Providers.Add(provider);
        await dbContext.SaveChangesAsync();
        return provider;
    }
}