using System.Data.SqlTypes;

using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Jobs.ListVisitsOnDate;
using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Infrastructure.Identity;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// <see cref="VisitListReader"/> on the test SQL Server container (<see cref="SqlServerTestDatabase"/>), Design Note
/// 3.3-T4: the date range, the order and the isolation between Providers.
/// </summary>
/// <remarks>
/// Every test seeds Providers of its own, so tests share the database. A Visit cannot be dated before today, so the
/// range is read around <see cref="Day"/>(3): its day 2 before is tomorrow.
/// </remarks>
public sealed class VisitListReaderTests
{
    private const string Chicago = "America/Chicago";

    [Fact]
    public async Task Reads_the_Visits_from_the_first_to_the_last_day_and_none_outside()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(
            provider.Id,
            Visit(Day(1), 9, "Two days before"),
            Visit(Day(2), 22, "The day before", endHour: 1),
            Visit(Day(3), 10, "That day"),
            Visit(Day(4), 8, "The next day"),
            Visit(Day(5), 9, "Two days after"));

        var rows = await ListAsync(provider.Id, Day(2), Day(4));

        Assert.Equal(
            [IdOf(job, "The day before"), IdOf(job, "That day"), IdOf(job, "The next day")],
            rows.Select(row => row.VisitId));
        var dayBefore = rows[0];
        Assert.Equal(job.Id, dayBefore.JobId);
        Assert.Equal(Day(2), dayBefore.Date);
        Assert.Equal(new TimeOnly(22, 0), dayBefore.StartTime);
        Assert.Equal(new TimeOnly(1, 0), dayBefore.EndTime);
    }

    [Fact]
    public async Task Rows_are_ordered_by_date_then_start_time_then_Job_id_then_Visit_id()
    {
        var provider = await SeedProviderAsync();
        var first = await SaveNewJobAsync(
            provider.Id,
            Visit(Day(4), 8, "Next day"),
            Visit(Day(3), 14, "Afternoon"),
            Visit(Day(3), 9, "Morning A"),
            Visit(Day(3), 9, "Morning B"));
        var second = await SaveNewJobAsync(provider.Id, Visit(Day(3), 9, "Morning, other Job"), Visit(Day(2), 23, "Day before", endHour: 1));

        var rows = await ListAsync(provider.Id, Day(2), Day(4));

        // SQL Server orders uniqueidentifier values its own way; SqlGuid compares them the same way.
        var sameJob = new[] { IdOf(first, "Morning A"), IdOf(first, "Morning B") }.OrderBy(id => new SqlGuid(id)).ToArray();
        Guid[] mornings = new SqlGuid(first.Id) < new SqlGuid(second.Id)
            ? [.. sameJob, IdOf(second, "Morning, other Job")]
            : [IdOf(second, "Morning, other Job"), .. sameJob];
        Assert.Equal(
            [IdOf(second, "Day before"), .. mornings, IdOf(first, "Afternoon"), IdOf(first, "Next day")],
            rows.Select(row => row.VisitId));
    }

    [Fact]
    public async Task Each_Provider_reads_only_its_own_Visits_and_nobody_signed_in_reads_none()
    {
        var providerA = await SeedProviderAsync();
        var providerB = await SeedProviderAsync();
        var jobOfA = await SaveNewJobAsync(providerA.Id, Visit(Day(3), 10, "Of A"));
        var jobOfB = await SaveNewJobAsync(providerB.Id, Visit(Day(3), 10, "Of B"));

        Assert.Equal(IdOf(jobOfA, "Of A"), Assert.Single(await ListAsync(providerA.Id, Day(2), Day(4))).VisitId);
        Assert.Equal(IdOf(jobOfB, "Of B"), Assert.Single(await ListAsync(providerB.Id, Day(2), Day(4))).VisitId);
        Assert.Empty(await ListAsync(currentProviderId: null, Day(2), Day(4)));
    }

    [Fact]
    public async Task A_Provider_with_no_Visits_in_the_range_gets_an_empty_list()
    {
        var provider = await SeedProviderAsync();
        await SaveNewJobAsync(provider.Id, Visit(Day(5), 10, "Later"));

        Assert.Empty(await ListAsync(provider.Id, Day(2), Day(4)));
    }

    // Design note decision B: a Canceled Job's Visits don't count for the overlap. JobStatus.Canceled comes with the Job
    // statuses story (3.5); when it is on this branch, add the filter to VisitListReader and write this test (deferred-work.md).
    [Fact(Skip = "Needs JobStatus.Canceled from the Job statuses story (3.5): then filter Canceled Jobs out in VisitListReader.")]
    public Task Leaves_out_the_Visits_of_Canceled_Jobs() => Task.CompletedTask;

    private static DateTime LocalNow() => JobRules.NowIn(DateTimeOffset.UtcNow, Chicago);

    /// <summary>Today in Chicago plus <paramref name="days"/>.</summary>
    private static DateOnly Day(int days) => DateOnly.FromDateTime(LocalNow()).AddDays(days);

    private static VisitInput Visit(DateOnly date, int startHour, string purpose, int? endHour = null) =>
        new(date, new TimeOnly(startHour, 0), new TimeOnly(endHour ?? startHour + 1, 0), purpose);

    private static Guid IdOf(Job job, string purpose) => job.Visits.Single(visit => visit.Purpose == purpose).Id;

    private static async Task<IReadOnlyList<DayVisit>> ListAsync(Guid? currentProviderId, DateOnly from, DateOnly to)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId);
        return await new VisitListReader(dbContext).ListAsync(from, to, CancellationToken.None);
    }

    private static async Task<Job> SaveNewJobAsync(Guid providerId, params VisitInput[] visits)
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
        var job = Job.Create(providerId, customer.Id, DateTimeOffset.UtcNow, Chicago, null, "Fix kitchen sink", visits);
        var repository = new JobRepository(dbContext);
        repository.Add(job);
        Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
        return job;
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
        var email = $"visit-list.{Guid.NewGuid():N}@example.com";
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