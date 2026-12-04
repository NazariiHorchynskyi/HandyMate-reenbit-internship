using System.Net;

using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Application.Jobs;
using ServiceProvider.Tests.Shared;

using static ServiceProvider.Api.Tests.Controllers.JobsControllerTests;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// <c>POST /api/jobs/{jobId}/estimates</c> on a Job with an Invoice (Story 4.5, Design Note 4.5-T1): the Invoice port is
/// swapped for one the test sets. The tests share one API and one reader (<see cref="InvoiceApi"/>), and each test starts
/// with no Invoice and nothing asked. They reuse the Job and Estimate helpers of <see cref="JobsControllerTests"/>.
/// </summary>
public sealed class JobsControllerInvoiceTests : IClassFixture<JobsControllerInvoiceTests.InvoiceApi>
{
    private readonly ApiFactory _factory;
    private readonly SettableJobInvoiceReader _invoices;

    public JobsControllerInvoiceTests(InvoiceApi api)
    {
        ArgumentNullException.ThrowIfNull(api);
        _factory = api.Factory;
        _invoices = api.Invoices;
        _invoices.Reset();
    }

    [Fact]
    public async Task A_Job_with_an_Invoice_returns_400_job_invoiced_on_jobId_saves_nothing_and_uses_no_number()
    {
        _invoices.HasInvoice = true;
        using var client = _factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));
        var jobId = created.GetProperty("id").GetGuid();

        using var response = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(jobId), ValidEstimateBody());

        Assert.Equal([("jobId", ErrorCodes.JobInvoiced)], await AssertValidationFailedAsync(response));
        Assert.Equal([jobId], _invoices.Asked);
        Assert.Equal(0, await CountEstimatesAsync(_factory, provider));
        Assert.Equal(0, await CountLineItemsAsync(_factory, provider));
        _invoices.HasInvoice = false;
        using var saved = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(jobId), ValidEstimateBody());
        Assert.Equal(HttpStatusCode.Created, saved.StatusCode);
        Assert.Equal("E-0001", (await ReadJsonAsync(saved)).GetProperty("number").GetString());
    }

    [Theory]
    [InlineData("Canceled", "job.locked")]
    [InlineData("Completed", "job.completed_locked")]
    public async Task A_locked_Job_with_an_Invoice_returns_its_lock_code_and_the_Invoice_is_not_asked(string status, string code)
    {
        _invoices.HasInvoice = true;
        using var client = _factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));
        var locked = await LockJobAsync(client, provider, created, status);

        using var response = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(locked.GetProperty("id").GetGuid()), ValidEstimateBody());

        Assert.Equal([("jobId", code)], await AssertValidationFailedAsync(response));
        Assert.Empty(_invoices.Asked);
        Assert.Equal(0, await CountEstimatesAsync(_factory, provider));
    }

    [Fact]
    public async Task A_Job_with_an_Estimate_and_an_Invoice_returns_409_estimate_already_exists()
    {
        using var client = _factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, _) = await CreateEstimateAsync(client, provider);
        _invoices.HasInvoice = true;

        using var response = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(jobId), ValidEstimateBody());

        await AssertEstimateAlreadyExistsAsync(response);
        Assert.Equal(1, await CountEstimatesAsync(_factory, provider));
    }

    [Fact]
    public async Task The_Invoice_is_answered_before_the_items_and_the_tax_rate()
    {
        _invoices.HasInvoice = true;
        using var client = _factory.CreateClient();
        // No tax rate set up, so a Taxable item alone would be estimate.tax_rate_required.
        var provider = await SignUpAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));
        var jobId = created.GetProperty("id").GetGuid();

        foreach (var body in new object[]
        {
            new { items = Array.Empty<object>() },
            new { items = Enumerable.Repeat(EstimateItem("Valve", 45m, "Material", true, 2), 21).ToArray() },
            new { items = new[] { EstimateItem("Valve", 45m, "Material", true, 0) } },
            ValidEstimateBody(),
        })
        {
            using var response = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(jobId), body);

            Assert.Equal([("jobId", ErrorCodes.JobInvoiced)], await AssertValidationFailedAsync(response));
        }

        Assert.Equal(0, await CountEstimatesAsync(_factory, provider));
    }

    [Fact]
    public async Task Another_Providers_Job_with_an_Invoice_returns_404_and_the_Invoice_is_not_asked()
    {
        _invoices.HasInvoice = true;
        using var client = _factory.CreateClient();
        var owner = await SignUpWithTaxAsync(client);
        var other = await SignUpWithTaxAsync(client);
        var created = await CreateJobWithVisitsAsync(client, owner, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));

        using var foreign = await SendAsync(client, other, HttpMethod.Post, EstimatesOf(created.GetProperty("id").GetGuid()), ValidEstimateBody());

        await AssertNotFoundProblemAsync(foreign);
        Assert.Empty(_invoices.Asked);
    }

    /// <summary>One API on the test database for the class, with the Invoice port swapped for <see cref="Invoices"/>.</summary>
    public sealed class InvoiceApi : IAsyncLifetime
    {
        internal SettableJobInvoiceReader Invoices { get; } = new();

        internal ApiFactory Factory { get; private set; } = null!;

        // The reader is scoped like the real one; every scope gets the same instance, so a test sets what the API answers.
        public async Task InitializeAsync() => Factory = new ApiFactory(
            connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(),
            configureServices: services => services.AddScoped<IJobInvoiceReader>(_ => Invoices));

        public async Task DisposeAsync() => await Factory.DisposeAsync();
    }

    /// <summary>Stands in for the Invoice port until Epic 5: answers <see cref="HasInvoice"/> and records the Jobs asked about.</summary>
    internal sealed class SettableJobInvoiceReader : IJobInvoiceReader
    {
        private readonly List<Guid> _asked = [];

        // Set by the test thread and read on the request threads.
        private volatile bool _hasInvoice;

        public bool HasInvoice
        {
            get => _hasInvoice;
            set => _hasInvoice = value;
        }

        public IReadOnlyList<Guid> Asked
        {
            get
            {
                lock (_asked)
                {
                    return [.. _asked];
                }
            }
        }

        /// <summary>No Invoice and nothing asked, as at the start of each test.</summary>
        public void Reset()
        {
            HasInvoice = false;
            lock (_asked)
            {
                _asked.Clear();
            }
        }

        public Task<bool> HasInvoiceAsync(Guid jobId, CancellationToken cancellationToken)
        {
            lock (_asked)
            {
                _asked.Add(jobId);
            }

            return Task.FromResult(HasInvoice);
        }
    }
}