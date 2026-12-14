using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Jobs.ListJobs;
using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Infrastructure.Identity;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// <see cref="JobListReader"/> on the test SQL Server container (<see cref="SqlServerTestDatabase"/>), Design Note 3.7-T1:
/// the next and the last Visit at a fixed local now, the row content, the order, the isolation between Providers and the
/// shape of the one SQL query; and whether the Job has an Estimate (Design Note 4.14-T1) or an Invoice (Design Note 5.6-T1).
/// </summary>
/// <remarks>
/// Every test seeds Providers of its own, so tests share the database. The Jobs are created on <see cref="CreatedAt"/>,
/// days before the local now the reader gets, so Visits on "yesterday" are valid when the Job is made.
/// </remarks>
public sealed class JobListReaderTests
{
    private const string Chicago = "America/Chicago";

    private static readonly DateTimeOffset CreatedAt = new(2026, 11, 20, 18, 0, 0, TimeSpan.Zero);
    private static readonly DateOnly Today = new(2026, 11, 29);
    private static readonly DateOnly Yesterday = Today.AddDays(-1);
    private static readonly DateOnly Tomorrow = Today.AddDays(1);

    [Fact]
    public async Task A_Provider_with_no_Jobs_gets_an_empty_list()
    {
        var provider = await SeedProviderAsync();

        Assert.Empty(await ListAsync(provider.Id, At(10, 0)));
    }

    [Theory]
    [InlineData(10, 0, 1)]
    [InlineData(8, 30, 0)]
    public async Task The_next_Visit_is_the_earliest_one_not_yet_over_and_the_last_Visit_is_null(int hour, int minute, int nextDayOffset)
    {
        var provider = await SeedProviderAsync();
        await SaveJobAsync(
            provider.Id,
            visits:
            [
                new VisitInput(Tomorrow, new TimeOnly(8, 0), new TimeOnly(9, 0), "Tomorrow"),
                new VisitInput(Yesterday, new TimeOnly(8, 0), new TimeOnly(9, 0), "Yesterday"),
                new VisitInput(Today, new TimeOnly(8, 0), new TimeOnly(9, 0), "Today"),
            ]);

        var row = Assert.Single(await ListAsync(provider.Id, At(hour, minute)));

        var expected = Today.AddDays(nextDayOffset);
        Assert.Equal(
            new JobListVisit(expected, new TimeOnly(8, 0), new TimeOnly(9, 0), nextDayOffset == 0 ? "Today" : "Tomorrow"),
            row.NextVisit);
        Assert.Null(row.LastVisit);
    }

    [Fact]
    public async Task A_Visit_that_ends_exactly_now_is_over()
    {
        var provider = await SeedProviderAsync();
        await SaveJobAsync(provider.Id, visits: [new VisitInput(Today, new TimeOnly(8, 0), new TimeOnly(9, 0), "Inspect the leak")]);

        var running = Assert.Single(await ListAsync(provider.Id, At(8, 59, 59)));
        var over = Assert.Single(await ListAsync(provider.Id, At(9, 0)));

        var visit = new JobListVisit(Today, new TimeOnly(8, 0), new TimeOnly(9, 0), "Inspect the leak");
        Assert.Equal(visit, running.NextVisit);
        Assert.Null(running.LastVisit);
        Assert.Null(over.NextVisit);
        Assert.Equal(visit, over.LastVisit);
    }

    [Fact]
    public async Task With_every_Visit_over_the_next_Visit_is_null_and_the_last_is_the_latest_by_date_and_start_time()
    {
        var provider = await SeedProviderAsync();
        await SaveJobAsync(
            provider.Id,
            visits:
            [
                new VisitInput(Today, new TimeOnly(7, 0), new TimeOnly(8, 0), "Short one"),
                new VisitInput(Today, new TimeOnly(6, 0), new TimeOnly(17, 0), "All day"),
                new VisitInput(Yesterday, new TimeOnly(9, 0), new TimeOnly(10, 0), "Yesterday"),
            ]);

        var row = Assert.Single(await ListAsync(provider.Id, At(18, 0)));

        // The last Visit is the latest by date and start time: the 7:00 Visit starts later, so it is the latest, although the 6:00 one ends later.
        Assert.Null(row.NextVisit);
        Assert.Equal(new JobListVisit(Today, new TimeOnly(7, 0), new TimeOnly(8, 0), "Short one"), row.LastVisit);
    }

    [Fact]
    public async Task Two_Visits_at_the_same_date_and_start_time_are_ordered_by_the_order_entered()
    {
        var provider = await SeedProviderAsync();
        await SaveJobAsync(
            provider.Id,
            visits:
            [
                new VisitInput(Tomorrow, new TimeOnly(8, 0), new TimeOnly(9, 0), "First entered"),
                new VisitInput(Tomorrow, new TimeOnly(8, 0), new TimeOnly(10, 0), "Second entered"),
            ]);

        var next = Assert.Single(await ListAsync(provider.Id, At(10, 0)));
        var last = Assert.Single(await ListAsync(provider.Id, new DateTime(2026, 12, 1, 0, 0, 0)));

        Assert.Equal("First entered", next.NextVisit?.Purpose);
        Assert.Null(next.LastVisit);
        Assert.Null(last.NextVisit);
        Assert.Equal("Second entered", last.LastVisit?.Purpose);
    }

    [Theory]
    [InlineData(-1, 0, 30, true)]
    [InlineData(-1, 1, 0, false)]
    [InlineData(-1, 0, 59, true)]
    [InlineData(0, 23, 30, true)]
    [InlineData(-2, 0, 30, false)]
    public async Task A_Visit_past_midnight_is_over_only_at_its_end_the_next_day(int dayOffset, int hour, int minute, bool isNext)
    {
        var provider = await SeedProviderAsync();
        var visit = new VisitInput(Today.AddDays(dayOffset), new TimeOnly(22, 0), new TimeOnly(1, 0), "Emergency call");
        await SaveJobAsync(provider.Id, visits: [visit]);

        var row = Assert.Single(await ListAsync(provider.Id, At(hour, minute)));

        var expected = new JobListVisit(visit.Date, visit.StartTime, visit.EndTime, visit.Purpose);
        Assert.Equal(isNext ? expected : null, row.NextVisit);
        Assert.Equal(isNext ? null : expected, row.LastVisit);
    }

    [Fact]
    public async Task A_row_has_the_status_the_payment_and_the_cancel_days()
    {
        var provider = await SeedProviderAsync();
        var active = await SaveJobAsync(provider.Id);
        var canceled = await SaveJobAsync(provider.Id);
        var completed = await SaveJobAsync(provider.Id);
        await ChangeAsync(provider.Id, canceled.Id, job => job.Cancel(new DateOnly(2026, 11, 27)));
        await ChangeAsync(provider.Id, completed.Id, job => job.Complete(new DateOnly(2026, 11, 26)));

        var rows = (await ListAsync(provider.Id, At(10, 0))).ToDictionary(row => row.Id);

        Assert.Equal(3, rows.Count);
        Assert.Equal(JobStatus.Active, rows[active.Id].Status);
        Assert.Null(rows[active.Id].PaidOn);
        Assert.Null(rows[active.Id].CanceledOn);
        Assert.Equal(JobStatus.Canceled, rows[canceled.Id].Status);
        Assert.Equal(new DateOnly(2026, 11, 27), rows[canceled.Id].CanceledOn);
        Assert.Null(rows[canceled.Id].PaidOn);
        Assert.Equal(JobStatus.Completed, rows[completed.Id].Status);
        Assert.Equal(new DateOnly(2026, 11, 26), rows[completed.Id].PaidOn);
        Assert.Null(rows[completed.Id].CanceledOn);
    }

    [Fact]
    public async Task A_row_has_the_description_the_address_and_the_Customers_name_and_phones_in_saved_order_or_none()
    {
        var provider = await SeedProviderAsync();
        var full = await SaveJobAsync(
            provider.Id,
            address: "12 Main St, Apt #4",
            customerName: "Anna Rivers",
            phones: ["5559998888", "5552345678"],
            description: "Fix kitchen sink");
        var empty = await SaveJobAsync(provider.Id, address: null, customerName: "Bob Stone", phones: [], description: "Mow the lawn");

        var rows = (await ListAsync(provider.Id, At(10, 0))).ToDictionary(row => row.Id);

        Assert.Equal("Fix kitchen sink", rows[full.Id].Description);
        Assert.Equal("12 Main St, Apt #4", rows[full.Id].Address);
        Assert.Equal("Anna Rivers", rows[full.Id].CustomerName);
        Assert.Equal(["5559998888", "5552345678"], rows[full.Id].CustomerPhones);
        Assert.Equal("Mow the lawn", rows[empty.Id].Description);
        Assert.Null(rows[empty.Id].Address);
        Assert.Equal("Bob Stone", rows[empty.Id].CustomerName);
        Assert.Empty(rows[empty.Id].CustomerPhones);
    }

    // Changed in BUG-020: Jobs of one day used to follow SQL Server's order of their ids (scrambled); now the newest first.
    [Fact]
    public async Task Rows_are_ordered_newest_Job_first_also_within_a_day()
    {
        var provider = await SeedProviderAsync();
        var oldest = await SaveJobAsync(provider.Id, createdAt: CreatedAt.AddDays(-2));
        var first = await SaveJobAsync(provider.Id, createdAt: CreatedAt);
        var second = await SaveJobAsync(provider.Id, createdAt: CreatedAt.AddMilliseconds(4));
        var third = await SaveJobAsync(provider.Id, createdAt: CreatedAt.AddMinutes(5));
        var middle = await SaveJobAsync(provider.Id, createdAt: CreatedAt.AddDays(-1));

        var rows = await ListAsync(provider.Id, At(10, 0));

        Assert.Equal([third.Id, second.Id, first.Id, middle.Id, oldest.Id], rows.Select(row => row.Id));
    }

    [Fact]
    public async Task A_Job_whose_id_is_not_version_7_goes_last_in_its_creation_day()
    {
        var provider = await SeedProviderAsync();
        var oldest = await SaveJobAsync(provider.Id, createdAt: CreatedAt.AddDays(-2));
        var middle = await SaveJobAsync(provider.Id, createdAt: CreatedAt.AddDays(-1));
        var newest = await SaveJobAsync(provider.Id, createdAt: CreatedAt);
        // Not made by Job.Create: a version-4 id with the creation day of `middle`, so it comes after `middle` and before
        // `oldest` (the day before).
        var v4Id = Guid.NewGuid();
        await using (var dbContext = await CreateContextAsync(currentProviderId: null))
        {
            await dbContext.Database.ExecuteSqlAsync($"""
                INSERT INTO Jobs (Id, ProviderId, CustomerId, Description, Status, CreatedOn, Version)
                VALUES ({v4Id}, {provider.Id}, {newest.CustomerId}, 'Fix the gate', 'Active', {middle.CreatedOn}, 0);
                """);
        }

        var rows = await ListAsync(provider.Id, At(10, 0));

        Assert.Equal([newest.Id, middle.Id, v4Id, oldest.Id], rows.Select(row => row.Id));
    }

    [Fact]
    public async Task A_Job_with_no_Visits_has_neither_a_next_nor_a_last_Visit()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveJobAsync(provider.Id);

        // No endpoint can delete the last Visit; only the database can leave a Job without one.
        await using (var dbContext = await CreateContextAsync(provider.Id))
        {
            await dbContext.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM Visits WHERE JobId = {job.Id}");
        }

        var row = Assert.Single(await ListAsync(provider.Id, At(10, 0)));

        Assert.Equal(job.Id, row.Id);
        Assert.Null(row.NextVisit);
        Assert.Null(row.LastVisit);
    }

    [Fact]
    public async Task Each_Provider_sees_only_its_own_Jobs_and_nobody_signed_in_sees_none()
    {
        var providerA = await SeedProviderAsync();
        var providerB = await SeedProviderAsync();
        var jobOfA = await SaveJobAsync(providerA.Id);
        var jobOfB = await SaveJobAsync(providerB.Id);

        Assert.Equal(jobOfA.Id, Assert.Single(await ListAsync(providerA.Id, At(10, 0))).Id);
        Assert.Equal(jobOfB.Id, Assert.Single(await ListAsync(providerB.Id, At(10, 0))).Id);
        Assert.Empty(await ListAsync(currentProviderId: null, At(10, 0)));
    }

    [Fact]
    public async Task HasEstimate_is_true_for_a_Job_with_an_Estimate_in_any_status_and_false_for_one_without()
    {
        var provider = await SeedProviderAsync();
        var without = await SaveJobAsync(provider.Id);
        var withDraft = await SaveJobAsync(provider.Id);
        var withCanceled = await SaveJobAsync(provider.Id);
        var withApproved = await SaveJobAsync(provider.Id);
        var withNotApproved = await SaveJobAsync(provider.Id);
        await SaveEstimateAsync(provider.Id, withDraft.Id);
        await SaveEstimateAsync(provider.Id, withCanceled.Id);
        await SaveEstimateAsync(provider.Id, withApproved.Id, estimate => estimate.Approve(DateTimeOffset.UtcNow, Chicago));
        await SaveEstimateAsync(provider.Id, withNotApproved.Id, estimate => estimate.Reject("Too much", DateTimeOffset.UtcNow, Chicago));
        await ChangeAsync(provider.Id, withCanceled.Id, job => job.Cancel(new DateOnly(2026, 11, 27)));

        var rows = (await ListAsync(provider.Id, At(10, 0))).ToDictionary(row => row.Id);

        Assert.False(rows[without.Id].HasEstimate);
        Assert.True(rows[withDraft.Id].HasEstimate);
        Assert.True(rows[withCanceled.Id].HasEstimate);
        Assert.True(rows[withApproved.Id].HasEstimate);
        Assert.True(rows[withNotApproved.Id].HasEstimate);
    }

    [Fact]
    public async Task Another_Providers_Estimate_is_never_counted()
    {
        var providerA = await SeedProviderAsync();
        var providerB = await SeedProviderAsync();
        var jobOfA = await SaveJobAsync(providerA.Id);
        var jobOfB = await SaveJobAsync(providerB.Id);
        await SaveEstimateAsync(providerA.Id, jobOfA.Id);

        var rowOfA = Assert.Single(await ListAsync(providerA.Id, At(10, 0)));
        var rowOfB = Assert.Single(await ListAsync(providerB.Id, At(10, 0)));

        Assert.Equal((jobOfA.Id, true), (rowOfA.Id, rowOfA.HasEstimate));
        Assert.Equal((jobOfB.Id, false), (rowOfB.Id, rowOfB.HasEstimate));
    }

    [Fact]
    public async Task HasInvoice_is_true_for_a_Job_with_an_Invoice_in_any_status_with_or_without_an_Estimate_and_false_for_one_without()
    {
        var provider = await SeedProviderAsync();
        var without = await SaveJobAsync(provider.Id);
        var pending = await SaveJobAsync(provider.Id);
        var rejected = await SaveJobAsync(provider.Id);
        var paid = await SaveJobAsync(provider.Id);
        var canceled = await SaveJobAsync(provider.Id);
        var fromEstimate = await SaveJobAsync(provider.Id);
        await SaveInvoiceAsync(provider.Id, pending.Id);
        await SaveInvoiceAsync(provider.Id, rejected.Id, InvoiceStatus.Rejected);
        await SaveInvoiceAsync(provider.Id, paid.Id, InvoiceStatus.Paid);
        await SaveInvoiceAsync(provider.Id, canceled.Id, InvoiceStatus.Canceled);
        await SaveEstimateAsync(provider.Id, fromEstimate.Id);
        await ApproveEstimateOfAsync(provider.Id, fromEstimate.Id);

        var rows = (await ListAsync(provider.Id, At(10, 0))).ToDictionary(row => row.Id);

        Assert.False(rows[without.Id].HasInvoice);
        Assert.False(rows[without.Id].HasEstimate);
        Assert.True(rows[pending.Id].HasInvoice);
        Assert.False(rows[pending.Id].HasEstimate);
        Assert.True(rows[rejected.Id].HasInvoice);
        Assert.True(rows[paid.Id].HasInvoice);
        Assert.True(rows[canceled.Id].HasInvoice);
        Assert.True(rows[fromEstimate.Id].HasInvoice);
        Assert.True(rows[fromEstimate.Id].HasEstimate);
    }

    [Fact]
    public async Task HasInvoice_is_false_again_once_the_Invoice_is_deleted()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveJobAsync(provider.Id);
        var invoice = await SaveInvoiceAsync(provider.Id, job.Id);
        Assert.True(Assert.Single(await ListAsync(provider.Id, At(10, 0))).HasInvoice);

        await using (var plain = await CreateContextAsync(currentProviderId: null))
        {
            await plain.Database.ExecuteSqlAsync($"DELETE FROM InvoiceLineItems WHERE InvoiceId = {invoice.Id}");
            await plain.Database.ExecuteSqlAsync($"DELETE FROM Invoices WHERE Id = {invoice.Id}");
        }

        Assert.False(Assert.Single(await ListAsync(provider.Id, At(10, 0))).HasInvoice);
    }

    [Fact]
    public async Task Another_Providers_Invoice_is_never_counted_for_HasInvoice()
    {
        var providerA = await SeedProviderAsync();
        var providerB = await SeedProviderAsync();
        var jobOfA = await SaveJobAsync(providerA.Id);
        var jobOfB = await SaveJobAsync(providerB.Id);
        await SaveInvoiceAsync(providerA.Id, jobOfA.Id);

        var rowOfA = Assert.Single(await ListAsync(providerA.Id, At(10, 0)));
        var rowOfB = Assert.Single(await ListAsync(providerB.Id, At(10, 0)));

        Assert.Equal((jobOfA.Id, true), (rowOfA.Id, rowOfA.HasInvoice));
        Assert.Equal((jobOfB.Id, false), (rowOfB.Id, rowOfB.HasInvoice));
    }

    [Fact]
    public async Task The_list_is_read_by_one_SQL_command_with_OUTER_APPLY_and_no_ROW_NUMBER()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveJobAsync(
            provider.Id,
            visits:
            [
                new VisitInput(Yesterday, new TimeOnly(8, 0), new TimeOnly(9, 0), "Yesterday"),
                new VisitInput(Tomorrow, new TimeOnly(8, 0), new TimeOnly(9, 0), "Tomorrow"),
            ]);
        await SaveEstimateAsync(provider.Id, job.Id);
        var invoiced = await SaveJobAsync(provider.Id);
        await SaveInvoiceAsync(provider.Id, invoiced.Id);

        var commands = new List<string>();
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(await SqlServerTestDatabase.GetConnectionStringAsync())
            .LogTo(commands.Add, [RelationalEventId.CommandExecuting])
            .Options;
        await using var dbContext = new AppDbContext(options, new FixedCurrentProvider(provider.Id));

        var rows = await new JobListReader(dbContext).ListAsync(At(10, 0), CancellationToken.None);
        Assert.Equal(2, rows.Count);
        Assert.True(rows.Single(row => row.Id == job.Id).HasEstimate);
        Assert.True(rows.Single(row => row.Id == invoiced.Id).HasInvoice);

        var sql = Assert.Single(commands);
        Assert.Contains("OUTER APPLY", sql, StringComparison.Ordinal);
        Assert.DoesNotContain("ROW_NUMBER", sql, StringComparison.Ordinal);
    }

    private static DateTime At(int hour, int minute, int second = 0) => Today.ToDateTime(new TimeOnly(hour, minute, second));

    private static async Task<IReadOnlyList<JobListItem>> ListAsync(Guid? currentProviderId, DateTime localNow)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId);
        return await new JobListReader(dbContext).ListAsync(localNow, CancellationToken.None);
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

    /// <summary>
    /// An Estimate of the Job with one item that is not Taxable, so the Provider needs no tax rate; `answer` (the Customer's
    /// Approve or Reject) is applied before the one save.
    /// </summary>
    private static async Task SaveEstimateAsync(Guid providerId, Guid jobId, Action<Estimate>? answer = null)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        var repository = new EstimateRepository(dbContext);
        var provider = (await new ProviderRepository(dbContext).FindAsync(providerId, CancellationToken.None))!;
        var job = (await new JobRepository(dbContext).FindAsync(jobId, CancellationToken.None))!;
        var customer = (await new CustomerRepository(dbContext).FindAsync(job.CustomerId, CancellationToken.None))!;
        var estimate = Estimate.Create(
            provider,
            job,
            customer,
            DateTimeOffset.UtcNow,
            [new EstimateLineItemInput("Labor", 80.5m, CatalogItemType.Service, TaxStatus.NotTaxable, 1)]);
        answer?.Invoke(estimate);
        repository.Add(estimate);
        Assert.Equal(EstimateSaveResult.Saved, await repository.SaveChangesAsync(CancellationToken.None));
    }

    /// <summary>The Customer approves the Job's Estimate, which also makes the Job's Pending Invoice from it (Story 5.1).</summary>
    private static async Task ApproveEstimateOfAsync(Guid providerId, Guid jobId)
    {
        Guid estimateId;
        await using (var dbContext = await CreateContextAsync(providerId))
        {
            estimateId = await dbContext.Estimates.AsNoTracking().Where(estimate => estimate.JobId == jobId).Select(estimate => estimate.Id).SingleAsync();
        }

        await DirectInvoiceTestData.ApproveEstimateAsync(providerId, estimateId);
    }

    /// <summary>
    /// An Invoice of the Job made as the Invoice repository does, with one item that is not Taxable, so the Provider needs no tax
    /// rate; a status other than Pending is set in the database, as only Pending is made by the app now.
    /// </summary>
    private static async Task<Invoice> SaveInvoiceAsync(Guid providerId, Guid jobId, InvoiceStatus status = InvoiceStatus.Pending)
    {
        var (result, invoice) = await DirectInvoiceTestData.CreateAsync(providerId, jobId, DirectInvoiceTestData.Labor);
        Assert.Equal(InvoiceSaveResult.Saved, result);
        if (status != InvoiceStatus.Pending)
        {
            await using var plain = await CreateContextAsync(currentProviderId: null);
            await plain.Database.ExecuteSqlAsync($"UPDATE Invoices SET Status = {status.ToString()} WHERE Id = {invoice.Id}");
        }

        return invoice;
    }

    /// <summary>A Customer and a Job of it, created at <paramref name="createdAt"/> (<see cref="CreatedAt"/> by default).</summary>
    private static async Task<Job> SaveJobAsync(
        Guid providerId,
        IReadOnlyList<VisitInput>? visits = null,
        string? address = null,
        string customerName = "Test Customer",
        IReadOnlyList<string>? phones = null,
        string description = "Fix kitchen sink",
        DateTimeOffset? createdAt = null)
    {
        var utcNow = createdAt ?? CreatedAt;
        await using var dbContext = await CreateContextAsync(providerId);
        var customer = Customer.Create(
            providerId,
            utcNow,
            customerName,
            "customer@example.com",
            phones ?? ["5552345678"],
            [new CustomerAddressInput("12 Main St", CustomerAddressLabel.Home)],
            null,
            null,
            null);
        dbContext.Customers.Add(customer);
        var job = Job.Create(
            providerId,
            customer.Id,
            utcNow,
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
    private static async Task<Provider> SeedProviderAsync()
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        var email = $"job-list.{Guid.NewGuid():N}@example.com";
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