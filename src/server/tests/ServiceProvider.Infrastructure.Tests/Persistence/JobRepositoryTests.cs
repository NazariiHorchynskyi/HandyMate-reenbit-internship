using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Infrastructure.Identity;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// <see cref="JobRepository"/> and the edit-conflict versions of a Job and its Visits (Story 3.3, Design Note 3.3-T1b,
/// section 2, step 6), on the test SQL Server container (<see cref="SqlServerTestDatabase"/>): two devices load the same
/// Job, and the database refuses the second save.
/// </summary>
/// <remarks>Every test seeds Providers of its own, so tests share the database.</remarks>
public sealed class JobRepositoryTests
{
    private const string Chicago = "America/Chicago";

    [Fact]
    public async Task A_Visit_update_after_another_update_of_the_same_Visit_returns_false_and_keeps_the_first()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id);
        var visitId = job.Visits.Single().Id;
        await using var first = await CreateContextAsync(provider.Id);
        await using var second = await CreateContextAsync(provider.Id);
        var firstRepository = new JobRepository(first);
        var secondRepository = new JobRepository(second);
        var firstCopy = (await firstRepository.FindAsync(job.Id, CancellationToken.None))!;
        var secondCopy = (await secondRepository.FindAsync(job.Id, CancellationToken.None))!;

        firstCopy.UpdateVisit(visitId, Visit("First"), LocalNow());
        Assert.True(await firstRepository.SaveChangesAsync(CancellationToken.None));
        secondCopy.UpdateVisit(visitId, Visit("Second"), LocalNow());
        Assert.False(await secondRepository.SaveChangesAsync(CancellationToken.None));

        var stored = (await LoadAsync(provider.Id, job.Id)).Visits.Single();
        Assert.Equal("First", stored.Purpose);
        Assert.Equal(1, stored.Version);
    }

    [Fact]
    public async Task A_Visit_add_after_another_add_to_the_same_Job_returns_false_and_saves_nothing()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id);
        await using var first = await CreateContextAsync(provider.Id);
        await using var second = await CreateContextAsync(provider.Id);
        var firstRepository = new JobRepository(first);
        var secondRepository = new JobRepository(second);
        var firstCopy = (await firstRepository.FindAsync(job.Id, CancellationToken.None))!;
        var secondCopy = (await secondRepository.FindAsync(job.Id, CancellationToken.None))!;

        firstCopy.AddVisit(Visit("First"), DateTimeOffset.UtcNow, LocalNow());
        Assert.True(await firstRepository.SaveChangesAsync(CancellationToken.None));
        secondCopy.AddVisit(Visit("Second"), DateTimeOffset.UtcNow, LocalNow());
        Assert.False(await secondRepository.SaveChangesAsync(CancellationToken.None));

        var stored = await LoadAsync(provider.Id, job.Id);
        Assert.Equal(["Fix the leak", "First"], stored.Visits.OrderBy(visit => visit.Position).Select(visit => visit.Purpose));
        Assert.Equal(1, stored.Version);
    }

    [Fact]
    public async Task A_Visit_update_after_another_device_deleted_that_Visit_returns_false()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id, "Check the pump");
        var deletedId = job.Visits.Single(visit => visit.Purpose == "Check the pump").Id;
        await using var first = await CreateContextAsync(provider.Id);
        await using var second = await CreateContextAsync(provider.Id);
        var firstRepository = new JobRepository(first);
        var secondRepository = new JobRepository(second);
        var firstCopy = (await firstRepository.FindAsync(job.Id, CancellationToken.None))!;
        var secondCopy = (await secondRepository.FindAsync(job.Id, CancellationToken.None))!;

        firstCopy.RemoveVisit(deletedId, LocalNow());
        Assert.True(await firstRepository.SaveChangesAsync(CancellationToken.None));
        secondCopy.UpdateVisit(deletedId, Visit("Second"), LocalNow());
        Assert.False(await secondRepository.SaveChangesAsync(CancellationToken.None));

        var stored = await LoadAsync(provider.Id, job.Id);
        Assert.Equal("Fix the leak", Assert.Single(stored.Visits).Purpose);
        Assert.Equal(1, stored.Version);
    }

    [Fact]
    public async Task A_Visit_add_after_another_device_deleted_a_Visit_of_the_same_Job_returns_false_and_saves_nothing()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id, "Check the pump");
        var deletedId = job.Visits.Single(visit => visit.Purpose == "Check the pump").Id;
        await using var first = await CreateContextAsync(provider.Id);
        await using var second = await CreateContextAsync(provider.Id);
        var firstRepository = new JobRepository(first);
        var secondRepository = new JobRepository(second);
        var firstCopy = (await firstRepository.FindAsync(job.Id, CancellationToken.None))!;
        var secondCopy = (await secondRepository.FindAsync(job.Id, CancellationToken.None))!;

        firstCopy.RemoveVisit(deletedId, LocalNow());
        Assert.True(await firstRepository.SaveChangesAsync(CancellationToken.None));
        secondCopy.AddVisit(Visit("Second"), DateTimeOffset.UtcNow, LocalNow());
        Assert.False(await secondRepository.SaveChangesAsync(CancellationToken.None));

        var stored = await LoadAsync(provider.Id, job.Id);
        Assert.Equal("Fix the leak", Assert.Single(stored.Visits).Purpose);
        Assert.Equal(1, stored.Version);
    }

    [Fact]
    public async Task A_Visit_delete_after_another_device_updated_that_Visit_returns_false_and_keeps_it()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id, "Check the pump");
        var visitId = job.Visits.Single(visit => visit.Purpose == "Check the pump").Id;
        await using var first = await CreateContextAsync(provider.Id);
        await using var second = await CreateContextAsync(provider.Id);
        var firstRepository = new JobRepository(first);
        var secondRepository = new JobRepository(second);
        var firstCopy = (await firstRepository.FindAsync(job.Id, CancellationToken.None))!;
        var secondCopy = (await secondRepository.FindAsync(job.Id, CancellationToken.None))!;

        firstCopy.UpdateVisit(visitId, Visit("First"), LocalNow());
        Assert.True(await firstRepository.SaveChangesAsync(CancellationToken.None));
        secondCopy.RemoveVisit(visitId, LocalNow());
        Assert.False(await secondRepository.SaveChangesAsync(CancellationToken.None));

        var stored = await LoadAsync(provider.Id, job.Id);
        Assert.Equal(["Fix the leak", "First"], stored.Visits.OrderBy(visit => visit.Position).Select(visit => visit.Purpose));
        Assert.Equal(1, stored.Visits.Single(visit => visit.Id == visitId).Version);
        Assert.Equal(0, stored.Version);
    }

    private static DateTime LocalNow() => JobRules.NowIn(DateTimeOffset.UtcNow, Chicago);

    // Tomorrow in Chicago, so the Visit is never locked while the test runs.
    private static VisitInput Visit(string purpose) =>
        new(DateOnly.FromDateTime(LocalNow()).AddDays(1), new TimeOnly(9, 0), new TimeOnly(10, 0), purpose);

    /// <summary>A Job with the Visit "Fix the leak", then one Visit for each of <paramref name="morePurposes"/>.</summary>
    private static async Task<Job> SaveNewJobAsync(Guid providerId, params string[] morePurposes)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        var customer = Customer.Create(
            providerId,
            DateTimeOffset.UtcNow,
            "Test Customer",
            "customer@example.com",
            ["5552345678"],
            [new CustomerAddressInput("12 Main St", CustomerAddressLabel.Home)],
            null,
            null,
            null);
        dbContext.Customers.Add(customer);
        var job = Job.Create(providerId, customer.Id, DateTimeOffset.UtcNow, Chicago, null, "Fix kitchen sink", [Visit("Fix the leak"), .. morePurposes.Select(Visit)]);
        var repository = new JobRepository(dbContext);
        repository.Add(job);
        Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
        return job;
    }

    private static async Task<Job> LoadAsync(Guid providerId, Guid jobId)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        return await dbContext.Jobs.AsNoTracking().SingleAsync(job => job.Id == jobId);
    }

    private static async Task<AppDbContext> CreateContextAsync(Guid? currentProviderId)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(await SqlServerTestDatabase.GetConnectionStringAsync())
            .Options;
        ICurrentProvider currentProvider = currentProviderId is { } id ? new FixedCurrentProvider(id) : NoCurrentProvider.Instance;
        return new AppDbContext(options, currentProvider);
    }

    /// <summary>A new user with a Provider. The database is shared, so the rows are unique to the test.</summary>
    private static async Task<Provider> SeedProviderAsync()
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        var email = $"jobs.{Guid.NewGuid():N}@example.com";
        var user = new ApplicationUser
        {
            UserName = email,
            NormalizedUserName = email.ToUpperInvariant(),
            Email = email,
            NormalizedEmail = email.ToUpperInvariant(),
        };
        var provider = Provider.Create(user.Id, DateTimeOffset.UtcNow, Chicago);
        dbContext.Users.Add(user);
        dbContext.Providers.Add(provider);
        await dbContext.SaveChangesAsync();
        return provider;
    }

    private sealed record FixedCurrentProvider(Guid? ProviderId) : ICurrentProvider;
}