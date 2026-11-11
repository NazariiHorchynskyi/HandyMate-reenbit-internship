using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Application.Auth;
using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Infrastructure.Identity;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// The <see cref="AppDbContext.ProviderIsolationFilter"/> query filter on <see cref="AppDbContext.Providers"/>
/// (Design Note 1.3-T5, decisions A and D) and the save guard on <see cref="Provider"/> rows
/// (<see cref="ProviderIsolationSaveChangesInterceptor"/>, §2 write table), on the test SQL Server container
/// (<see cref="SqlServerTestDatabase"/>).
/// </summary>
public sealed class ProviderIsolationTests
{
    [Fact]
    public async Task Each_Provider_reads_only_its_own_row()
    {
        var (providerA, providerB) = await SeedTwoProvidersAsync();

        await using var asA = await CreateContextAsync(providerA.Id);
        await using var asB = await CreateContextAsync(providerB.Id);

        // No Where: the filter alone limits the whole table to one row.
        Assert.Equal([providerA.Id], await asA.Providers.Select(p => p.Id).ToListAsync());
        Assert.Equal([providerB.Id], await asB.Providers.Select(p => p.Id).ToListAsync());
    }

    [Fact]
    public async Task Another_Providers_id_finds_nothing()
    {
        var (providerA, providerB) = await SeedTwoProvidersAsync();

        await using var asA = await CreateContextAsync(providerA.Id);

        Assert.Null(await asA.Providers.SingleOrDefaultAsync(p => p.Id == providerB.Id));
        Assert.Null(await asA.Providers.FindAsync(providerB.Id));
    }

    [Fact]
    public async Task No_current_Provider_reads_no_rows()
    {
        var (providerA, _) = await SeedTwoProvidersAsync();

        await using var anonymous = await CreateContextAsync(currentProviderId: null);

        // Fail closed: not even a row asked for by id.
        Assert.False(await anonymous.Providers.AnyAsync());
        Assert.Null(await anonymous.Providers.SingleOrDefaultAsync(p => p.Id == providerA.Id));
    }

    [Fact]
    public async Task Contexts_for_different_Providers_in_one_process_each_use_their_own_id()
    {
        // The model, with its filter, is built once and shared. If the filter captured the first context's Provider
        // instead of reading a context member, the second context would see the first one's row.
        var (providerA, providerB) = await SeedTwoProvidersAsync();

        await using var asA = await CreateContextAsync(providerA.Id);
        Assert.Equal([providerA.Id], await asA.Providers.Select(p => p.Id).ToListAsync());

        await using var asB = await CreateContextAsync(providerB.Id);
        Assert.Equal([providerB.Id], await asB.Providers.Select(p => p.Id).ToListAsync());

        // And the first one still sees only its own after the second has run.
        Assert.Equal([providerA.Id], await asA.Providers.Select(p => p.Id).ToListAsync());
    }

    [Fact]
    public async Task Named_opt_out_reads_across_Providers()
    {
        var (providerA, providerB) = await SeedTwoProvidersAsync();

        await using var asA = await CreateContextAsync(providerA.Id);

        var ids = await asA.Providers
            .IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter])
            .Where(p => p.Id == providerA.Id || p.Id == providerB.Id)
            .Select(p => p.Id)
            .ToListAsync();
        Assert.Equal(new[] { providerA.Id, providerB.Id }.Order(), ids.Order());
    }

    [Fact]
    public async Task FindProviderId_works_with_no_current_Provider()
    {
        // Sign-in and refresh run without an access token; AccountService opts out of the filter by name.
        var (providerA, _) = await SeedTwoProvidersAsync();
        var connectionString = await SqlServerTestDatabase.GetConnectionStringAsync();
        await using var services = InfrastructureServices.Build(new Dictionary<string, string?>
        {
            ["ConnectionStrings:Default"] = connectionString,
        });
        await using var scope = services.CreateAsyncScope();

        Assert.Same(NoCurrentProvider.Instance, scope.ServiceProvider.GetRequiredService<ICurrentProvider>());
        Assert.False(await scope.ServiceProvider.GetRequiredService<AppDbContext>().Providers.AnyAsync());
        var accountService = scope.ServiceProvider.GetRequiredService<IAccountService>();
        Assert.Equal(providerA.Id, await accountService.FindProviderIdAsync(providerA.UserId, CancellationToken.None));
    }

    [Theory]
    [InlineData(EntityState.Modified)]
    [InlineData(EntityState.Deleted)]
    public async Task Changing_another_Provider_loaded_through_the_opt_out_throws(EntityState change)
    {
        // A context made by hand, without DI: the guard comes with the context itself.
        var (providerA, providerB) = await SeedTwoProvidersAsync();

        await using (var asA = await CreateContextAsync(providerA.Id))
        {
            var foreign = await asA.Providers
                .IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter])
                .SingleAsync(p => p.Id == providerB.Id);
            Change(asA, foreign, change);

            await Assert.ThrowsAsync<InvalidOperationException>(() => asA.SaveChangesAsync());
        }

        Assert.Equal(providerB.TimeZoneId, (await LoadIgnoringIsolationAsync(providerB.Id))?.TimeZoneId);
    }

    [Theory]
    [InlineData(EntityState.Modified)]
    [InlineData(EntityState.Deleted)]
    public async Task Changing_a_Provider_with_no_current_Provider_throws(EntityState change)
    {
        var (providerA, _) = await SeedTwoProvidersAsync();

        await using (var anonymous = await CreateContextAsync(currentProviderId: null))
        {
            var provider = await anonymous.Providers
                .IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter])
                .SingleAsync(p => p.Id == providerA.Id);
            Change(anonymous, provider, change);

            await Assert.ThrowsAsync<InvalidOperationException>(() => anonymous.SaveChangesAsync());
        }

        Assert.Equal(providerA.TimeZoneId, (await LoadIgnoringIsolationAsync(providerA.Id))?.TimeZoneId);
    }

    [Fact]
    public async Task Own_Provider_can_be_modified()
    {
        var (providerA, _) = await SeedTwoProvidersAsync();

        await using (var asA = await CreateContextAsync(providerA.Id))
        {
            var own = await asA.Providers.SingleAsync();
            Change(asA, own, EntityState.Modified);
            await asA.SaveChangesAsync();
        }

        Assert.Equal(ChangedTimeZoneId, (await LoadIgnoringIsolationAsync(providerA.Id))?.TimeZoneId);
    }

    [Fact]
    public async Task Adding_a_Provider_is_allowed_with_a_current_Provider_too()
    {
        // With no current Provider it is the seed (and sign-up); a token of another Provider does not block it either.
        var (providerA, _) = await SeedTwoProvidersAsync();

        await using (var asA = await CreateContextAsync(providerA.Id))
        {
            var added = NewProvider(asA);
            await asA.SaveChangesAsync();

            Assert.NotNull(await LoadIgnoringIsolationAsync(added.Id));
        }
    }

    private const string ChangedTimeZoneId = "Europe/Kyiv";

    private static void Change(AppDbContext dbContext, Provider provider, EntityState change)
    {
        if (change == EntityState.Deleted)
        {
            dbContext.Providers.Remove(provider);
        }
        else
        {
            // Provider has no public setters; a change through the entry is what a later use case would save.
            dbContext.Entry(provider).Property(p => p.TimeZoneId).CurrentValue = ChangedTimeZoneId;
        }
    }

    /// <summary>The row as stored, read through the named opt-out with no current Provider.</summary>
    private static async Task<Provider?> LoadIgnoringIsolationAsync(Guid id)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        return await dbContext.Providers
            .IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter])
            .AsNoTracking()
            .SingleOrDefaultAsync(p => p.Id == id);
    }

    private static async Task<AppDbContext> CreateContextAsync(Guid? currentProviderId)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(await SqlServerTestDatabase.GetConnectionStringAsync())
            .Options;
        ICurrentProvider currentProvider = currentProviderId is { } id ? new FixedCurrentProvider(id) : NoCurrentProvider.Instance;
        return new AppDbContext(options, currentProvider);
    }

    /// <summary>Two new users with a Provider each. The database is shared, so the rows are unique to the test.</summary>
    private static async Task<(Provider A, Provider B)> SeedTwoProvidersAsync()
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        var providers = new[] { NewProvider(dbContext), NewProvider(dbContext) };

        // Inserts need no current Provider (sign-up does the same).
        await dbContext.SaveChangesAsync();

        return (providers[0], providers[1]);
    }

    private static Provider NewProvider(AppDbContext dbContext)
    {
        var email = $"isolation.{Guid.NewGuid():N}@example.com";
        var user = new ApplicationUser
        {
            UserName = email,
            NormalizedUserName = email.ToUpperInvariant(),
            Email = email,
            NormalizedEmail = email.ToUpperInvariant(),
        };
        var provider = Provider.Create(user.Id, DateTimeOffset.UtcNow, "America/Chicago");

        dbContext.Users.Add(user);
        dbContext.Providers.Add(provider);
        return provider;
    }

    private sealed record FixedCurrentProvider(Guid? ProviderId) : ICurrentProvider;
}