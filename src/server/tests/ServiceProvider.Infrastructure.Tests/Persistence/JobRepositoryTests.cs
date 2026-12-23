using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Jobs;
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
public sealed partial class JobRepositoryTests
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

    [Fact]
    public async Task A_canceled_Job_is_read_back_Canceled_with_its_day_the_next_version_and_the_same_Visits()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id, "Check the pump");

        await ChangeAsync(provider.Id, job.Id, stored => stored.Cancel(new DateOnly(2026, 11, 25), TestDocumentDetails.Any));

        var details = await ReadAsync(provider.Id, job.Id);
        Assert.Equal(JobStatus.Canceled, details.Status);
        Assert.Equal(new DateOnly(2026, 11, 25), details.CanceledOn);
        Assert.Null(details.PaidOn);
        Assert.Equal(1, details.Version);
        Assert.Equal(2, details.Visits.Count);
        Assert.All(details.Visits, visit => Assert.Equal(0, visit.Version));
    }

    [Fact]
    public async Task A_Job_moved_back_to_Active_is_read_back_Active_without_CanceledOn()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id);
        await ChangeAsync(provider.Id, job.Id, stored => stored.Cancel(new DateOnly(2026, 11, 25), TestDocumentDetails.Any));

        await ChangeAsync(provider.Id, job.Id, stored => stored.MoveToActive());

        var details = await ReadAsync(provider.Id, job.Id);
        Assert.Equal(JobStatus.Active, details.Status);
        Assert.Null(details.CanceledOn);
        Assert.Null(details.PaidOn);
        Assert.Equal(2, details.Version);
    }

    [Fact]
    public async Task A_completed_Job_is_read_back_Completed_with_its_payment_day()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id);

        await ChangeAsync(provider.Id, job.Id, stored => stored.Complete(new DateOnly(2026, 11, 26)));

        var details = await ReadAsync(provider.Id, job.Id);
        Assert.Equal(JobStatus.Completed, details.Status);
        Assert.Equal(new DateOnly(2026, 11, 26), details.PaidOn);
        Assert.Null(details.CanceledOn);
        Assert.Equal(1, details.Version);
    }

    [Fact]
    public async Task A_cancel_after_another_device_canceled_the_same_Job_returns_false_and_keeps_the_first_day()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id);
        await using var first = await CreateContextAsync(provider.Id);
        await using var second = await CreateContextAsync(provider.Id);
        var firstRepository = new JobRepository(first);
        var secondRepository = new JobRepository(second);
        var firstCopy = (await firstRepository.FindAsync(job.Id, CancellationToken.None))!;
        var secondCopy = (await secondRepository.FindAsync(job.Id, CancellationToken.None))!;

        firstCopy.Cancel(new DateOnly(2026, 11, 25), TestDocumentDetails.Any);
        Assert.True(await firstRepository.SaveChangesAsync(CancellationToken.None));
        secondCopy.Cancel(new DateOnly(2026, 11, 26), TestDocumentDetails.Any);
        Assert.False(await secondRepository.SaveChangesAsync(CancellationToken.None));

        var details = await ReadAsync(provider.Id, job.Id);
        Assert.Equal(new DateOnly(2026, 11, 25), details.CanceledOn);
        Assert.Equal(1, details.Version);
    }

    [Fact]
    public async Task A_Visit_add_after_another_device_canceled_the_Job_returns_false_and_saves_nothing()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id);
        await using var first = await CreateContextAsync(provider.Id);
        await using var second = await CreateContextAsync(provider.Id);
        var firstRepository = new JobRepository(first);
        var secondRepository = new JobRepository(second);
        var firstCopy = (await firstRepository.FindAsync(job.Id, CancellationToken.None))!;
        var secondCopy = (await secondRepository.FindAsync(job.Id, CancellationToken.None))!;

        firstCopy.Cancel(new DateOnly(2026, 11, 25), TestDocumentDetails.Any);
        Assert.True(await firstRepository.SaveChangesAsync(CancellationToken.None));
        secondCopy.AddVisit(Visit("Second"), DateTimeOffset.UtcNow, LocalNow());
        Assert.False(await secondRepository.SaveChangesAsync(CancellationToken.None));

        var details = await ReadAsync(provider.Id, job.Id);
        Assert.Equal(JobStatus.Canceled, details.Status);
        Assert.Single(details.Visits);
    }

    [Fact]
    public async Task An_edited_Job_is_read_back_with_the_new_description_and_address_the_next_version_and_the_same_Visits()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id, "Check the pump");

        await ChangeAsync(provider.Id, job.Id, stored => stored.Update("Replace the water heater", "40 Oak Ave"));

        var details = await ReadAsync(provider.Id, job.Id);
        Assert.Equal("Replace the water heater", details.Description);
        Assert.Equal("40 Oak Ave", details.Address);
        Assert.Equal(1, details.Version);
        Assert.Equal(2, details.Visits.Count);
        Assert.All(details.Visits, visit => Assert.Equal(0, visit.Version));
    }

    [Fact]
    public async Task Remove_and_save_delete_the_Job_and_its_Visits_in_one_save_and_keep_the_Customer()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id, "Check the pump");
        Assert.Equal(2, await CountVisitsAsync(provider.Id, job.Id));

        await using (var dbContext = await CreateContextAsync(provider.Id))
        {
            var repository = new JobRepository(dbContext);
            var stored = (await repository.FindAsync(job.Id, CancellationToken.None))!;
            repository.Remove(stored);
            Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
        }

        await using var check = await CreateContextAsync(provider.Id);
        Assert.Null(await new JobRepository(check).GetAsync(job.Id, CancellationToken.None));
        Assert.Null(await new JobRepository(check).FindAsync(job.Id, CancellationToken.None));
        Assert.Equal(0, await CountVisitsAsync(provider.Id, job.Id));
        Assert.True(await check.Customers.AnyAsync(customer => customer.Id == job.CustomerId));
    }

    [Fact]
    public async Task A_delete_after_another_device_changed_the_Job_returns_false_and_keeps_it()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id);
        await using var first = await CreateContextAsync(provider.Id);
        await using var second = await CreateContextAsync(provider.Id);
        var firstRepository = new JobRepository(first);
        var secondRepository = new JobRepository(second);
        var firstCopy = (await firstRepository.FindAsync(job.Id, CancellationToken.None))!;
        var secondCopy = (await secondRepository.FindAsync(job.Id, CancellationToken.None))!;

        firstCopy.Update("Replace the water heater", null);
        Assert.True(await firstRepository.SaveChangesAsync(CancellationToken.None));
        secondRepository.Remove(secondCopy);
        Assert.False(await secondRepository.SaveChangesAsync(CancellationToken.None));

        var details = await ReadAsync(provider.Id, job.Id);
        Assert.Equal("Replace the water heater", details.Description);
        Assert.Single(details.Visits);
        Assert.Equal(1, await CountVisitsAsync(provider.Id, job.Id));
    }

    [Fact]
    public async Task The_read_says_an_Active_Job_can_be_deleted_and_has_no_draft_documents_or_expenses()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id);

        var details = await ReadAsync(provider.Id, job.Id);

        Assert.True(details.CanBeDeleted);
        Assert.False(details.HasDraftDocuments);
        Assert.False(details.HasExpenses);
    }

    [Fact]
    public async Task The_read_says_a_Canceled_or_a_Completed_Job_cannot_be_deleted()
    {
        var provider = await SeedProviderAsync();
        var canceled = await SaveNewJobAsync(provider.Id);
        var completed = await SaveNewJobAsync(provider.Id);
        await ChangeAsync(provider.Id, canceled.Id, stored => stored.Cancel(new DateOnly(2026, 11, 25), TestDocumentDetails.Any));
        await ChangeAsync(provider.Id, completed.Id, stored => stored.Complete(new DateOnly(2026, 11, 26)));

        var readCanceled = await ReadAsync(provider.Id, canceled.Id);
        var readCompleted = await ReadAsync(provider.Id, completed.Id);

        Assert.False(readCanceled.CanBeDeleted);
        Assert.False(readCompleted.CanBeDeleted);
        Assert.All(new[] { readCanceled, readCompleted }, details =>
        {
            Assert.False(details.HasDraftDocuments);
            Assert.False(details.HasExpenses);
        });
    }

    // The Visit rows of a Job, read past the owned collection, so a delete is proven to remove them from the database.
    private static async Task<int> CountVisitsAsync(Guid providerId, Guid jobId)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        return await dbContext.Database
            .SqlQuery<int>($"SELECT COUNT(*) AS [Value] FROM Visits WHERE JobId = {jobId}")
            .SingleAsync();
    }

    // Loads the Job tracked, applies the change the way a handler does and saves it.
    private static async Task ChangeAsync(Guid providerId, Guid jobId, Action<Job> change)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        var repository = new JobRepository(dbContext);
        var stored = (await repository.FindAsync(jobId, CancellationToken.None))!;
        change(stored);
        Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
    }

    private static async Task<JobDetails> ReadAsync(Guid providerId, Guid jobId)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        return (await new JobRepository(dbContext).GetAsync(jobId, CancellationToken.None))!;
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