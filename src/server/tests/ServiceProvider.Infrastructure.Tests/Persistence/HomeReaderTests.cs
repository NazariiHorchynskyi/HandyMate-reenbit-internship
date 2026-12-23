using System.Data.SqlTypes;

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;

using ServiceProvider.Application.Home.GetHome;
using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Infrastructure.Identity;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// <see cref="HomeReader"/> on the test SQL Server container (<see cref="SqlServerTestDatabase"/>), Design Note 3.8-T1:
/// the 3-day window, "not over" at a fixed local now, the order, the status filter, the row content, the isolation
/// between Providers and the shape of the Visits SQL.
/// </summary>
/// <remarks>
/// Every test seeds Providers of its own, so tests share the database. The Jobs are created on <see cref="CreatedAt"/>,
/// days before the local now the reader gets, so Visits on "yesterday" are valid when the Job is made.
/// </remarks>
public sealed class HomeReaderTests
{
    private const string Chicago = "America/Chicago";

    private static readonly DateTimeOffset CreatedAt = new(2026, 11, 20, 18, 0, 0, TimeSpan.Zero);
    private static readonly DateOnly Today = new(2026, 11, 30);
    private static readonly DateOnly Yesterday = Today.AddDays(-1);
    private static readonly DateOnly Tomorrow = Today.AddDays(1);

    [Fact]
    public async Task A_new_Provider_has_no_name_no_Jobs_and_no_Visits()
    {
        var provider = await SeedProviderAsync();

        var home = await GetAsync(provider.Id, At(10, 0));

        Assert.Equal(Today, home.Today);
        Assert.Null(home.BusinessName);
        Assert.False(home.HasJobs);
        Assert.Empty(home.Visits);
    }

    [Fact]
    public async Task The_business_name_comes_from_the_Company_profile()
    {
        var provider = await SeedProviderAsync(businessName: "Green Lawn Care");

        Assert.Equal("Green Lawn Care", (await GetAsync(provider.Id, At(10, 0))).BusinessName);
    }

    [Fact]
    public async Task Visits_only_next_week_leave_the_list_empty_but_hasJobs_true()
    {
        var provider = await SeedProviderAsync();
        await SaveJobAsync(provider.Id, visits: [new VisitInput(Today.AddDays(7), new TimeOnly(9, 0), new TimeOnly(10, 0), "Next week")]);

        var home = await GetAsync(provider.Id, At(10, 0));

        Assert.True(home.HasJobs);
        Assert.Empty(home.Visits);
    }

    [Fact]
    public async Task The_window_is_today_and_the_next_two_days()
    {
        var provider = await SeedProviderAsync();
        await SaveJobAsync(
            provider.Id,
            visits:
            [
                new VisitInput(Today.AddDays(3), new TimeOnly(15, 0), new TimeOnly(16, 0), "In 3 days"),
                new VisitInput(Today.AddDays(2), new TimeOnly(15, 0), new TimeOnly(16, 0), "In 2 days"),
                new VisitInput(Tomorrow, new TimeOnly(15, 0), new TimeOnly(16, 0), "Tomorrow"),
                new VisitInput(Today, new TimeOnly(15, 0), new TimeOnly(16, 0), "Today"),
            ]);

        var home = await GetAsync(provider.Id, At(10, 0));

        Assert.Equal(["Today", "Tomorrow", "In 2 days"], Purposes(home));
    }

    [Theory]
    [InlineData(10, 0, false)]
    [InlineData(8, 30, true)]
    [InlineData(8, 59, true)]
    [InlineData(9, 0, false)]
    [InlineData(7, 59, true)]
    public async Task A_Visit_that_ended_is_not_returned_one_going_on_is_and_one_ending_exactly_now_is_over(int hour, int minute, bool returned)
    {
        var provider = await SeedProviderAsync();
        await SaveJobAsync(provider.Id, visits: [new VisitInput(Today, new TimeOnly(8, 0), new TimeOnly(9, 0), "Inspect the leak")]);

        var home = await GetAsync(provider.Id, At(hour, minute));

        Assert.Equal(returned ? ["Inspect the leak"] : [], Purposes(home));
    }

    [Theory]
    [InlineData(0, 30, true)]
    [InlineData(0, 59, true)]
    [InlineData(1, 0, false)]
    [InlineData(1, 30, false)]
    public async Task A_Visit_of_yesterday_past_midnight_is_returned_until_its_end(int hour, int minute, bool returned)
    {
        var provider = await SeedProviderAsync();
        await SaveJobAsync(provider.Id, visits: [new VisitInput(Yesterday, new TimeOnly(22, 0), new TimeOnly(1, 0), "Emergency call")]);

        var home = await GetAsync(provider.Id, At(hour, minute));

        Assert.Equal(returned ? ["Emergency call"] : [], Purposes(home));
        if (returned)
        {
            Assert.Equal(Yesterday, Assert.Single(home.Visits).Date);
        }
    }

    [Fact]
    public async Task A_Visit_of_yesterday_that_ended_the_same_day_and_older_days_are_not_returned()
    {
        var provider = await SeedProviderAsync();
        await SaveJobAsync(
            provider.Id,
            visits:
            [
                new VisitInput(Yesterday, new TimeOnly(8, 0), new TimeOnly(9, 0), "Yesterday morning"),
                new VisitInput(Today.AddDays(-2), new TimeOnly(22, 0), new TimeOnly(1, 0), "Two days ago past midnight"),
            ]);

        Assert.Empty((await GetAsync(provider.Id, At(0, 30))).Visits);
    }

    [Fact]
    public async Task A_Visit_today_that_runs_past_midnight_is_returned_all_day()
    {
        var provider = await SeedProviderAsync();
        await SaveJobAsync(provider.Id, visits: [new VisitInput(Today, new TimeOnly(0, 10), new TimeOnly(0, 5), "Overnight")]);

        Assert.Equal(["Overnight"], Purposes(await GetAsync(provider.Id, At(23, 30))));
    }

    [Fact]
    public async Task Visits_are_ordered_by_date_start_time_the_order_entered_and_then_id()
    {
        var provider = await SeedProviderAsync();
        await SaveJobAsync(
            provider.Id,
            visits:
            [
                new VisitInput(Tomorrow, new TimeOnly(8, 0), new TimeOnly(9, 0), "Tomorrow 8"),
                new VisitInput(Today, new TimeOnly(15, 0), new TimeOnly(16, 0), "Today 15"),
                new VisitInput(Today, new TimeOnly(12, 0), new TimeOnly(13, 0), "Today 12 first entered"),
                new VisitInput(Today, new TimeOnly(12, 0), new TimeOnly(14, 0), "Today 12 second entered"),
            ]);

        var home = await GetAsync(provider.Id, At(10, 0));

        Assert.Equal(["Today 12 first entered", "Today 12 second entered", "Today 15", "Tomorrow 8"], Purposes(home));
    }

    [Fact]
    public async Task Visits_of_different_Jobs_at_the_same_date_and_start_time_are_ordered_by_id()
    {
        var provider = await SeedProviderAsync();
        await SaveJobAsync(provider.Id, visits: [new VisitInput(Today, new TimeOnly(12, 0), new TimeOnly(13, 0), "Same slot")]);
        await SaveJobAsync(provider.Id, visits: [new VisitInput(Today, new TimeOnly(12, 0), new TimeOnly(13, 0), "Same slot")]);

        var home = await GetAsync(provider.Id, At(10, 0));

        Assert.Equal(2, home.Visits.Count);

        // SQL Server orders uniqueidentifier values its own way; SqlGuid compares them the same way.
        Assert.Equal(
            home.Visits.Select(visit => visit.VisitId).OrderBy(id => new SqlGuid(id)),
            home.Visits.Select(visit => visit.VisitId));
    }

    [Fact]
    public async Task Visits_of_Canceled_and_Completed_Jobs_are_not_returned_but_hasJobs_is_true()
    {
        var provider = await SeedProviderAsync();
        var canceled = await SaveJobAsync(provider.Id, visits: [new VisitInput(Tomorrow, new TimeOnly(9, 0), new TimeOnly(10, 0), "Canceled Job")]);
        var completed = await SaveJobAsync(provider.Id, visits: [new VisitInput(Tomorrow, new TimeOnly(11, 0), new TimeOnly(12, 0), "Completed Job")]);
        await ChangeAsync(provider.Id, canceled.Id, job => job.Cancel(new DateOnly(2026, 11, 27), TestDocumentDetails.Any));
        await ChangeAsync(provider.Id, completed.Id, job => job.Complete(new DateOnly(2026, 11, 26)));

        var home = await GetAsync(provider.Id, At(10, 0));

        Assert.True(home.HasJobs);
        Assert.Empty(home.Visits);
    }

    [Fact]
    public async Task An_Active_Job_still_shows_its_Visits_next_to_a_Canceled_Job()
    {
        var provider = await SeedProviderAsync();
        var canceled = await SaveJobAsync(provider.Id, visits: [new VisitInput(Tomorrow, new TimeOnly(9, 0), new TimeOnly(10, 0), "Canceled Job")]);
        await SaveJobAsync(provider.Id, visits: [new VisitInput(Tomorrow, new TimeOnly(11, 0), new TimeOnly(12, 0), "Active Job")]);
        await ChangeAsync(provider.Id, canceled.Id, job => job.Cancel(new DateOnly(2026, 11, 27), TestDocumentDetails.Any));

        Assert.Equal(["Active Job"], Purposes(await GetAsync(provider.Id, At(10, 0))));
    }

    [Fact]
    public async Task A_Visit_has_its_ids_time_purpose_the_Customers_name_and_the_Jobs_address_and_description()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveJobAsync(
            provider.Id,
            visits: [new VisitInput(Tomorrow, new TimeOnly(22, 0), new TimeOnly(1, 0), "Replace the valve")],
            address: "12 Main St, Apt #4",
            customerName: "Anna Rivers",
            description: "Fix kitchen sink");

        var visit = Assert.Single((await GetAsync(provider.Id, At(10, 0))).Visits);

        Assert.Equal(job.Visits.Single().Id, visit.VisitId);
        Assert.Equal(job.Id, visit.JobId);
        Assert.Equal(Tomorrow, visit.Date);
        Assert.Equal(new TimeOnly(22, 0), visit.StartTime);
        Assert.Equal(new TimeOnly(1, 0), visit.EndTime);
        Assert.Equal("Replace the valve", visit.Purpose);
        Assert.Equal("Anna Rivers", visit.CustomerName);
        Assert.Equal("12 Main St, Apt #4", visit.Address);
        Assert.Equal("Fix kitchen sink", visit.JobDescription);
    }

    [Fact]
    public async Task A_Job_without_an_address_gives_a_null_address()
    {
        var provider = await SeedProviderAsync();
        await SaveJobAsync(provider.Id, address: null);

        Assert.Null(Assert.Single((await GetAsync(provider.Id, At(10, 0))).Visits).Address);
    }

    [Fact]
    public async Task Each_Provider_sees_only_its_own_name_and_Visits_and_nobody_signed_in_is_an_error()
    {
        var providerA = await SeedProviderAsync(businessName: "Name of A");
        var providerB = await SeedProviderAsync(businessName: "Name of B");
        await SaveJobAsync(providerA.Id, visits: [new VisitInput(Tomorrow, new TimeOnly(9, 0), new TimeOnly(10, 0), "Visit of A")]);
        await SaveJobAsync(providerB.Id, visits: [new VisitInput(Tomorrow, new TimeOnly(9, 0), new TimeOnly(10, 0), "Visit of B")]);

        var homeA = await GetAsync(providerA.Id, At(10, 0));
        var homeB = await GetAsync(providerB.Id, At(10, 0));

        Assert.Equal("Name of A", homeA.BusinessName);
        Assert.Equal(["Visit of A"], Purposes(homeA));
        Assert.Equal("Name of B", homeB.BusinessName);
        Assert.Equal(["Visit of B"], Purposes(homeB));

        // Nobody signed in: the filter hides every Provider, and a missing Provider is a bug, not an empty Home.
        await Assert.ThrowsAsync<InvalidOperationException>(() => GetAsync(currentProviderId: null, At(10, 0)));
    }

    [Fact]
    public async Task The_Visits_are_read_by_one_SQL_command_with_no_ROW_NUMBER()
    {
        var provider = await SeedProviderAsync();
        await SaveJobAsync(provider.Id, visits: [new VisitInput(Tomorrow, new TimeOnly(9, 0), new TimeOnly(10, 0), "Tomorrow")]);

        var commands = new List<string>();
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(await SqlServerTestDatabase.GetConnectionStringAsync())
            .LogTo(commands.Add, [RelationalEventId.CommandExecuting])
            .Options;
        await using var dbContext = new AppDbContext(options, new FixedCurrentProvider(provider.Id));

        Assert.Single((await new HomeReader(dbContext).GetAsync(At(10, 0), CancellationToken.None)).Visits);

        var sql = Assert.Single(commands, command => command.Contains("[Visits]", StringComparison.Ordinal));
        Assert.DoesNotContain("ROW_NUMBER", sql, StringComparison.Ordinal);
    }

    private static DateTime At(int hour, int minute) => Today.ToDateTime(new TimeOnly(hour, minute));

    private static string[] Purposes(HomeData home) => [.. home.Visits.Select(visit => visit.Purpose)];

    private static async Task<HomeData> GetAsync(Guid? currentProviderId, DateTime localNow)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId);
        return await new HomeReader(dbContext).GetAsync(localNow, CancellationToken.None);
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

    /// <summary>A Customer and a Job of it, created on <see cref="CreatedAt"/>.</summary>
    private static async Task<Job> SaveJobAsync(
        Guid providerId,
        IReadOnlyList<VisitInput>? visits = null,
        string? address = null,
        string customerName = "Test Customer",
        string description = "Fix kitchen sink")
    {
        await using var dbContext = await CreateContextAsync(providerId);
        var customer = Customer.Create(
            providerId,
            CreatedAt,
            customerName,
            "customer@example.com",
            ["5552345678"],
            [new CustomerAddressInput("12 Main St", CustomerAddressLabel.Home)],
            null,
            null,
            null);
        dbContext.Customers.Add(customer);
        var job = Job.Create(
            providerId,
            customer.Id,
            CreatedAt,
            Chicago,
            address,
            description,
            visits ?? [new VisitInput(Tomorrow, new TimeOnly(9, 0), new TimeOnly(10, 0), "Fix the leak")]);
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
    private static async Task<Provider> SeedProviderAsync(string? businessName = null)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        var email = $"home.{Guid.NewGuid():N}@example.com";
        var user = new ApplicationUser
        {
            UserName = email,
            NormalizedUserName = email.ToUpperInvariant(),
            Email = email,
            NormalizedEmail = email.ToUpperInvariant(),
        };
        var provider = Provider.Create(user.Id, DateTimeOffset.UtcNow, Chicago);
        if (businessName is not null)
        {
            provider.CompleteOnboarding(businessName, "5552345678");
        }

        dbContext.Users.Add(user);
        dbContext.Providers.Add(provider);
        await dbContext.SaveChangesAsync();
        return provider;
    }

    private sealed record FixedCurrentProvider(Guid? ProviderId) : ICurrentProvider;
}