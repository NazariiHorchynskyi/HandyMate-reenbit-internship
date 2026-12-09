using System.Net;
using System.Text.Json;

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Invoices;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// <c>POST /api/jobs/{jobId}/invoices</c>, the Invoice made directly in a Job with no Estimate (Story 5.2, Design Note 5.2-T1),
/// through real HTTP and SQL Server: the Invoice and its copies, the order of the checks, nothing saved and no number used for a
/// refusal, a double tap, an Estimate and an Invoice at the same moment (exactly one wins), a new Estimate on a Job with an
/// Invoice (the real reader), Delete job with the Invoice, and the isolation between Providers.
/// </summary>
public sealed partial class JobsControllerTests
{
    private static readonly string[] DirectInvoicePropertyNames =
        ["address", "createdOn", "customerName", "customerPhone", "id", "items", "jobId", "number", "status", "subtotal", "tax", "taxName", "taxRate", "total", "version"];

    [Fact]
    public async Task CreateInvoice_returns_201_with_the_Pending_Invoice_its_Location_and_the_read_returns_the_same_Invoice()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var customerId = await CreateCustomerAsync(client, provider, new { name = "Mary-Jane O'Brien", email = "mj@example.com", phones = TwoPhones });
        var jobId = await CreateJobAsync(client, provider, new
        {
            customerId,
            address = "12 Main St, Apt #4",
            description = "Fix kitchen sink",
            visits = new[] { Visit(Day(1, clock), "09:00:00", "10:00:00", "Inspect the leak") },
        });
        var jobBefore = await GetJobAsync(client, provider, jobId);

        using var created = await SendAsync(client, provider, HttpMethod.Post, InvoicesOf(jobId), new
        {
            items = new object[]
            {
                EstimateItem("  Valve ", 45m, "Material", true, 2),
                EstimateItem("Labor", 80.5m, "Service", false, 1),
            },
        });

        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        Assert.True(created.Headers.CacheControl?.NoStore);
        var invoice = await ReadJsonAsync(created);
        var invoiceId = invoice.GetProperty("id").GetGuid();
        Assert.Equal($"{InvoicesUrl}/{invoiceId}", created.Headers.Location?.AbsolutePath);
        Assert.Equal(DirectInvoicePropertyNames, PropertyNames(invoice));
        Assert.Equal(jobId, invoice.GetProperty("jobId").GetGuid());
        Assert.Equal(("I-0001", "Pending", 0), (invoice.GetProperty("number").GetString(), invoice.GetProperty("status").GetString(), invoice.GetProperty("version").GetInt32()));
        Assert.Equal(TodayIn(TimeZoneId, clock), invoice.GetProperty("createdOn").GetString());
        Assert.Equal(
            ("Mary-Jane O'Brien", "5553456789", "12 Main St, Apt #4"),
            (invoice.GetProperty("customerName").GetString(), invoice.GetProperty("customerPhone").GetString(), invoice.GetProperty("address").GetString()));
        Assert.Equal(
            ("Sales tax", 8.25m, 170.5m, 7.43m, 177.93m),
            (invoice.GetProperty("taxName").GetString(), invoice.GetProperty("taxRate").GetDecimal(), invoice.GetProperty("subtotal").GetDecimal(), invoice.GetProperty("tax").GetDecimal(), invoice.GetProperty("total").GetDecimal()));
        Assert.Equal(["Valve|45.00|Material|True|2", "Labor|80.50|Service|False|1"], ItemsOf(invoice));
        Assert.Equal(invoice.ToString(), (await GetOkAsync(client, provider, $"{InvoicesUrl}/{invoiceId}")).ToString());

        // The Job shows the Invoice, has no Estimate, and keeps its version (the Invoice never raises it).
        var job = await GetJobAsync(client, provider, jobId);
        var summary = job.GetProperty("invoice");
        Assert.Equal(
            (invoiceId, "I-0001", "Pending", 177.93m),
            (summary.GetProperty("id").GetGuid(), summary.GetProperty("number").GetString(), summary.GetProperty("status").GetString(), summary.GetProperty("total").GetDecimal()));
        Assert.Equal(JsonValueKind.Null, job.GetProperty("estimate").ValueKind);
        Assert.Equal(jobBefore.GetProperty("version").GetInt32(), job.GetProperty("version").GetInt32());
    }

    [Fact]
    public async Task Invoice_numbers_go_I_0001_then_I_0002_on_their_own_counter_apart_from_the_Estimates()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        await CreateEstimateAsync(client, provider);

        var first = await CreateDirectInvoiceAsync(client, provider);
        var second = await CreateDirectInvoiceAsync(client, provider);

        Assert.Equal(("I-0001", "I-0002"), (first.Invoice.GetProperty("number").GetString(), second.Invoice.GetProperty("number").GetString()));
        var (_, estimate) = await CreateEstimateAsync(client, provider);
        Assert.Equal("E-0002", estimate.GetProperty("number").GetString());
    }

    [Fact]
    public async Task The_Invoice_stores_the_tax_of_the_moment_and_a_later_change_of_the_Tax_settings_does_not_touch_it()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (_, invoice) = await CreateDirectInvoiceAsync(client, provider);

        await SetUpTaxAsync(client, provider, 20m);

        Assert.Equal(invoice.ToString(), (await GetOkAsync(client, provider, $"{InvoicesUrl}/{invoice.GetProperty("id").GetGuid()}")).ToString());
        Assert.Equal(8.25m, invoice.GetProperty("taxRate").GetDecimal());
    }

    [Fact]
    public async Task No_Taxable_item_saves_with_no_tax_whether_a_rate_is_set_or_not_and_the_Taxable_one_needs_a_rate()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var withRate = await SignUpWithTaxAsync(client);
        var withoutRate = await SignUpAsync(client);
        var body = new { items = new[] { EstimateItem("Labor", 80.5m, "Service", false, 3) } };

        foreach (var provider in new[] { withRate, withoutRate })
        {
            var job = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));
            using var response = await SendAsync(client, provider, HttpMethod.Post, InvoicesOf(job.GetProperty("id").GetGuid()), body);

            Assert.Equal(HttpStatusCode.Created, response.StatusCode);
            var invoice = await ReadJsonAsync(response);
            Assert.Equal((241.5m, 241.5m), (invoice.GetProperty("subtotal").GetDecimal(), invoice.GetProperty("total").GetDecimal()));
            Assert.Equal(
                (JsonValueKind.Null, JsonValueKind.Null, JsonValueKind.Null),
                (invoice.GetProperty("taxName").ValueKind, invoice.GetProperty("taxRate").ValueKind, invoice.GetProperty("tax").ValueKind));
        }

        var another = await CreateJobWithVisitsAsync(client, withoutRate, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));
        using var taxable = await SendAsync(client, withoutRate, HttpMethod.Post, InvoicesOf(another.GetProperty("id").GetGuid()), ValidEstimateBody());
        Assert.Equal([("items", EstimateErrorCodes.TaxRateRequired)], await AssertValidationFailedAsync(taxable));
        Assert.Equal(1, await CountInvoicesAsync(factory, withoutRate));
    }

    [Fact]
    public async Task A_missing_or_another_Providers_Job_returns_the_same_404_and_saves_nothing()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var owner = await SignUpWithTaxAsync(client);
        var other = await SignUpWithTaxAsync(client);
        var created = await CreateJobWithVisitsAsync(client, owner, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));

        using var foreign = await SendAsync(client, other, HttpMethod.Post, InvoicesOf(created.GetProperty("id").GetGuid()), ValidEstimateBody());
        using var missing = await SendAsync(client, other, HttpMethod.Post, InvoicesOf(Guid.NewGuid()), ValidEstimateBody());

        Assert.Equal(await AssertNotFoundProblemAsync(missing), await AssertNotFoundProblemAsync(foreign));
        Assert.Equal((0, 0), (await CountInvoicesAsync(factory, owner), await CountInvoicesAsync(factory, other)));
    }

    [Fact]
    public async Task CreateInvoice_without_a_token_is_401_and_creates_nothing()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));

        using var response = await client.PostAsync(
            InvoicesOf(created.GetProperty("id").GetGuid()),
            new StringContent("{}", System.Text.Encoding.UTF8, "application/json"));

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal(0, await CountInvoicesAsync(factory, provider));
    }

    [Fact]
    public async Task A_Canceled_and_a_Completed_Job_are_refused_on_jobId_before_the_Estimate_the_Invoice_and_the_items()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var canceled = await LockJobAsync(
            client, provider, await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak")), "Canceled");
        var completed = await LockJobAsync(
            client, provider, await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak")), "Completed");
        var noItems = new { items = Array.Empty<object>() };

        using var canceledResponse = await SendAsync(client, provider, HttpMethod.Post, InvoicesOf(canceled.GetProperty("id").GetGuid()), noItems);
        using var completedResponse = await SendAsync(client, provider, HttpMethod.Post, InvoicesOf(completed.GetProperty("id").GetGuid()), noItems);

        Assert.Equal([("jobId", ErrorCodes.JobLocked)], await AssertValidationFailedAsync(canceledResponse));
        Assert.Equal([("jobId", ErrorCodes.JobCompletedLocked)], await AssertValidationFailedAsync(completedResponse));
        Assert.Equal(0, await CountInvoicesAsync(factory, provider));
    }

    [Fact]
    public async Task A_Job_with_an_Estimate_of_any_status_is_estimate_exists_on_jobId_before_the_items_and_uses_no_number()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, estimate) = await CreateEstimateAsync(client, provider);

        // A Draft, then a Canceled one, both with a body that is wrong in every way.
        using (var draft = await SendAsync(client, provider, HttpMethod.Post, InvoicesOf(jobId), new { items = Array.Empty<object>() }))
        {
            Assert.Equal([("jobId", InvoiceErrorCodes.EstimateExists)], await AssertValidationFailedAsync(draft));
        }

        using (var cancel = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version = 0 }))
        {
            Assert.Equal(HttpStatusCode.OK, cancel.StatusCode);
        }

        using (var moved = await SendAsync(client, provider, HttpMethod.Post, MoveToActiveUrl(jobId), new { version = 1 }))
        {
            Assert.Equal(HttpStatusCode.OK, moved.StatusCode);
        }

        using (var again = await SendAsync(client, provider, HttpMethod.Post, InvoicesOf(jobId), ValidEstimateBody()))
        {
            Assert.Equal([("jobId", InvoiceErrorCodes.EstimateExists)], await AssertValidationFailedAsync(again));
        }

        Assert.Equal(0, await CountInvoicesAsync(factory, provider));
        Assert.Equal(estimate.GetProperty("id").GetGuid(), (await GetJobAsync(client, provider, jobId)).GetProperty("estimate").GetProperty("id").GetGuid());
        var (_, next) = await CreateDirectInvoiceAsync(client, provider);
        Assert.Equal("I-0001", next.GetProperty("number").GetString());
    }

    [Fact]
    public async Task A_second_Invoice_for_the_Job_is_409_already_exists_before_the_items_and_the_one_Invoice_stays()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, invoice) = await CreateDirectInvoiceAsync(client, provider);

        using var again = await SendAsync(client, provider, HttpMethod.Post, InvoicesOf(jobId), ValidEstimateBody());
        using var badItems = await SendAsync(client, provider, HttpMethod.Post, InvoicesOf(jobId), new { items = Array.Empty<object>() });

        await AssertInvoiceAlreadyExistsAsync(again);
        await AssertInvoiceAlreadyExistsAsync(badItems);
        Assert.Equal(1, await CountInvoicesAsync(factory, provider));
        Assert.Equal(invoice.ToString(), (await GetOkAsync(client, provider, $"{InvoicesUrl}/{invoice.GetProperty("id").GetGuid()}")).ToString());
        Assert.Equal((1, 0), await LastNumbersAsync(factory, provider));
    }

    [Fact]
    public async Task The_items_are_refused_none_then_too_many_alone_then_every_field_then_the_tax_rate_and_nothing_is_saved()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var job = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));
        var url = InvoicesOf(job.GetProperty("id").GetGuid());

        using var none = await SendAsync(client, provider, HttpMethod.Post, url, new { items = Array.Empty<object>() });
        using var missing = await SendAsync(client, provider, HttpMethod.Post, url, new { });
        using var tooMany = await SendAsync(
            client,
            provider,
            HttpMethod.Post,
            url,
            new { items = Enumerable.Range(0, 21).Select(_ => EstimateItem(" ", -1m, "Material", true, 0)).ToArray() });
        using var fields = await SendAsync(client, provider, HttpMethod.Post, url, new
        {
            items = new[] { EstimateItem("Valve", 45m, "Material", false, 2), EstimateItem(" ", 45m, "Material", false, 1000), EstimateItem("Tape", 1_000_000m, "Material", false, 1) },
        });
        using var tax = await SendAsync(client, provider, HttpMethod.Post, url, ValidEstimateBody());

        Assert.Equal([("items", EstimateErrorCodes.ItemsRequired)], await AssertValidationFailedAsync(none));
        Assert.Equal([("items", EstimateErrorCodes.ItemsRequired)], await AssertValidationFailedAsync(missing));
        Assert.Equal([("items", EstimateErrorCodes.TooManyItems)], await AssertValidationFailedAsync(tooMany));
        Assert.Equal(
            [
                ("items[1].name", EstimateItemErrorCodes.NameRequired),
                ("items[1].quantity", EstimateItemErrorCodes.QuantityOutOfRange),
                ("items[2].unitPrice", EstimateItemErrorCodes.PriceOutOfRange),
            ],
            await AssertValidationFailedAsync(fields));
        Assert.Equal([("items", EstimateErrorCodes.TaxRateRequired)], await AssertValidationFailedAsync(tax));
        Assert.Equal(0, await CountInvoicesAsync(factory, provider));
        Assert.Equal((0, 0), await LastNumbersAsync(factory, provider));
    }

    [Fact]
    public async Task Twenty_items_at_the_largest_price_and_quantity_are_saved_and_read_back_exactly()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        await SetUpTaxAsync(client, provider, 100m);
        var job = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));

        using var created = await SendAsync(client, provider, HttpMethod.Post, InvoicesOf(job.GetProperty("id").GetGuid()), new
        {
            items = Enumerable.Range(0, 20).Select(_ => EstimateItem("Valve", 999_999.99m, "Material", true, 999)).ToArray(),
        });

        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var invoice = await ReadJsonAsync(created);
        Assert.Equal(
            (19_979_999_800.20m, 19_979_999_800.20m, 39_959_999_600.40m),
            (invoice.GetProperty("subtotal").GetDecimal(), invoice.GetProperty("tax").GetDecimal(), invoice.GetProperty("total").GetDecimal()));
        Assert.Equal(invoice.ToString(), (await GetOkAsync(client, provider, $"{InvoicesUrl}/{invoice.GetProperty("id").GetGuid()}")).ToString());
    }

    [Theory]
    [InlineData("""{"items":[{"name":"Valve","unitPrice":45,"type":"Hours","taxable":true,"quantity":1}]}""")]
    [InlineData("""{"items":[{"name":"Valve","unitPrice":"45","type":"Material","taxable":true,"quantity":1}]}""")]
    [InlineData("""{"items":[{"name":"Valve","unitPrice":45,"type":"Material","taxable":true,"quantity":1.5}]}""")]
    [InlineData("""{"items":[{"name":"Valve","unitPrice":45,"type":"Material","taxable":"yes","quantity":1}]}""")]
    public async Task An_unreadable_Invoice_Line_item_returns_400_validation_failed_without_field_errors_and_saves_nothing(string json)
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));
        using var request = new HttpRequestMessage(HttpMethod.Post, InvoicesOf(created.GetProperty("id").GetGuid()))
        {
            Content = new StringContent(json, System.Text.Encoding.UTF8, "application/json"),
        };
        request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", provider.AccessToken);

        using var response = await client.SendAsync(request);

        await AssertUnreadableBodyAsync(response);
        Assert.Equal(0, await CountInvoicesAsync(factory, provider));
    }

    // The test server does not enforce [RequestSizeLimit] (Kestrel does), so this test runs the API on Kestrel.
    [Fact]
    public async Task An_Invoice_body_over_the_size_limit_returns_400_validation_failed_without_field_errors_and_saves_nothing()
    {
        using var factory = await DatabaseFactoryAsync();
        factory.UseKestrel(0);
        factory.StartServer();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));
        var json = JsonSerializer.Serialize(new { items = new[] { EstimateItem(new string('a', 65 * 1024), 45m, "Material", true, 2) } });
        using var request = new HttpRequestMessage(HttpMethod.Post, InvoicesOf(created.GetProperty("id").GetGuid()))
        {
            Content = new StringContent(json, System.Text.Encoding.UTF8, "application/json"),
        };
        request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", provider.AccessToken);

        using var response = await client.SendAsync(request);

        await AssertUnreadableBodyAsync(response);
        Assert.Equal(0, await CountInvoicesAsync(factory, provider));
    }

    // The gap of Story 4.5 closed: with the real reader a new Estimate on a Job with an Invoice is job.invoiced.
    [Fact]
    public async Task A_new_Estimate_on_a_Job_with_an_Invoice_is_job_invoiced_on_jobId_and_uses_no_number()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, _) = await CreateDirectInvoiceAsync(client, provider);

        using var refused = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(jobId), ValidEstimateBody());

        Assert.Equal([("jobId", ErrorCodes.JobInvoiced)], await AssertValidationFailedAsync(refused));
        Assert.Equal(0, await CountEstimatesAsync(factory, provider));
        Assert.Equal((1, 0), await LastNumbersAsync(factory, provider));
        var (_, estimate) = await CreateEstimateAsync(client, provider);
        Assert.Equal("E-0001", estimate.GetProperty("number").GetString());
    }

    [Fact]
    public async Task Another_Providers_Invoice_cannot_make_an_Estimate_refuse_and_is_not_seen()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var owner = await SignUpWithTaxAsync(client);
        var other = await SignUpWithTaxAsync(client);
        var (jobId, invoice) = await CreateDirectInvoiceAsync(client, owner);

        using var foreign = await SendAsync(client, other, HttpMethod.Get, $"{InvoicesUrl}/{invoice.GetProperty("id").GetGuid()}");
        using var estimate = await SendAsync(client, other, HttpMethod.Post, EstimatesOf(jobId), ValidEstimateBody());

        await AssertNotFoundProblemAsync(foreign);
        await AssertNotFoundProblemAsync(estimate);
        Assert.Equal(0, await CountEstimatesAsync(factory, other));
    }

    // A double tap: two requests at once. Exactly one Invoice is saved; the other is already_exists (or, when it read the Job
    // after the first save, refused by the check) and no number is used for it.
    [Fact]
    public async Task Two_Invoices_made_at_the_same_moment_for_one_Job_save_exactly_one()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);

        for (var round = 0; round < 5; round++)
        {
            var job = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));
            var url = InvoicesOf(job.GetProperty("id").GetGuid());

            var responses = await Task.WhenAll(
                SendAsync(client, provider, HttpMethod.Post, url, ValidEstimateBody()),
                SendAsync(client, provider, HttpMethod.Post, url, ValidEstimateBody()));
            try
            {
                Assert.Equal([HttpStatusCode.Created, HttpStatusCode.Conflict], responses.Select(response => response.StatusCode).Order());
                var loser = responses.Single(response => response.StatusCode == HttpStatusCode.Conflict);
                await AssertInvoiceAlreadyExistsAsync(loser);
            }
            finally
            {
                foreach (var response in responses)
                {
                    response.Dispose();
                }
            }
        }

        Assert.Equal(5, await CountInvoicesAsync(factory, provider));
        Assert.Equal((5, 0), await LastNumbersAsync(factory, provider));
    }

    // Decision H (Story 5.2): the Job's Version is checked by the save of both creates. The other device's request runs once,
    // after the handler has read the Job and before the save, so the outcome does not depend on timing.
    [Theory]
    [InlineData("invoice", "cancel", "job.locked")]
    [InlineData("invoice", "complete", "job.completed_locked")]
    [InlineData("invoice", "edit", null)]
    [InlineData("estimate", "cancel", "job.locked")]
    [InlineData("estimate", "complete", "job.completed_locked")]
    [InlineData("estimate", "edit", null)]
    public async Task A_create_that_loses_the_race_to_a_change_of_the_Job_on_another_device_stores_nothing_and_answers_the_Jobs_new_state(
        string document,
        string change,
        string? code)
    {
        var races = new JobRaces();
        using var factory = new ApiFactory(
            connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(),
            configureServices: services =>
            {
                var invoices = services.Single(service => service.ServiceType == typeof(IInvoiceRepository));
                var estimates = services.Single(service => service.ServiceType == typeof(IEstimateRepository));
                services.Remove(invoices);
                services.Remove(estimates);
                services.AddScoped<IInvoiceRepository>(provider => new RacingInvoiceRepository(
                    (IInvoiceRepository)ActivatorUtilities.CreateInstance(provider, invoices.ImplementationType!),
                    races));
                services.AddScoped<IEstimateRepository>(provider => new RacingEstimateRepository(
                    (IEstimateRepository)ActivatorUtilities.CreateInstance(provider, estimates.ImplementationType!),
                    races));
            });
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var jobId = await CreateJobAsync(client, provider, ValidJob(await CreateCustomerAsync(client, provider)));
        races.BeforeSave = change switch
        {
            "cancel" => async () =>
            {
                using var canceled = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version = 0 });
                Assert.Equal(HttpStatusCode.OK, canceled.StatusCode);
            }
            ,
            "complete" => () => CompleteJobAsync(provider, jobId),
            _ => async () =>
            {
                using var edited = await SendAsync(client, provider, HttpMethod.Put, JobUrl(jobId), new { description = "Replace the water heater", version = 0 });
                Assert.Equal(HttpStatusCode.OK, edited.StatusCode);
            }
            ,
        };

        using var response = await SendAsync(client, provider, HttpMethod.Post, document == "invoice" ? InvoicesOf(jobId) : EstimatesOf(jobId), ValidEstimateBody());

        if (code is null)
        {
            await AssertChangedElsewhereAsync(response);
        }
        else
        {
            Assert.Equal([("jobId", code)], await AssertValidationFailedAsync(response));
        }

        Assert.Equal(0, await CountInvoicesAsync(factory, provider));
        Assert.Equal(0, await CountEstimatesAsync(factory, provider));
        Assert.Equal((0, 0), await LastNumbersAsync(factory, provider));
    }

    private sealed class RacingInvoiceRepository(IInvoiceRepository inner, JobRaces races) : IInvoiceRepository
    {
        public void Add(Invoice invoice) => inner.Add(invoice);

        public Task<Customer?> FindCustomerAsync(Guid customerId, CancellationToken cancellationToken) => inner.FindCustomerAsync(customerId, cancellationToken);

        public async Task<InvoiceSaveResult> SaveChangesAsync(CancellationToken cancellationToken)
        {
            await races.RunBeforeSaveAsync();
            return await inner.SaveChangesAsync(cancellationToken);
        }
    }

    private sealed class RacingEstimateRepository(IEstimateRepository inner, JobRaces races) : IEstimateRepository
    {
        public void Add(Estimate estimate) => inner.Add(estimate);

        public Task<Estimate?> FindAsync(Guid estimateId, CancellationToken cancellationToken) => inner.FindAsync(estimateId, cancellationToken);

        public void Remove(Estimate estimate) => inner.Remove(estimate);

        public Task<bool> JobHasInvoiceAsync(Guid jobId, CancellationToken cancellationToken) => inner.JobHasInvoiceAsync(jobId, cancellationToken);

        public Task<Customer?> FindCustomerAsync(Guid customerId, CancellationToken cancellationToken) => inner.FindCustomerAsync(customerId, cancellationToken);

        public async Task<EstimateSaveResult> SaveChangesAsync(CancellationToken cancellationToken)
        {
            await races.RunBeforeSaveAsync();
            return await inner.SaveChangesAsync(cancellationToken);
        }
    }

    [Fact]
    public async Task Parallel_Invoices_for_different_Jobs_never_repeat_a_number_and_a_lost_save_is_409_changed_elsewhere()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var customerId = await CreateCustomerAsync(client, provider);
        var jobIds = new List<Guid>();
        for (var index = 0; index < 3; index++)
        {
            jobIds.Add(await CreateJobAsync(client, provider, ValidJob(customerId)));
        }

        var responses = await Task.WhenAll(jobIds.Select(jobId =>
            SendAsync(client, provider, HttpMethod.Post, InvoicesOf(jobId), ValidEstimateBody())));

        try
        {
            // There is no repeat: a save that lost to another number taken is a 409 changed_elsewhere, never a repeated number.
            var numbers = new List<string>();
            foreach (var response in responses)
            {
                Assert.True(response.StatusCode is HttpStatusCode.Created or HttpStatusCode.Conflict, $"Unexpected {response.StatusCode}.");
                if (response.StatusCode == HttpStatusCode.Created)
                {
                    numbers.Add((await ReadJsonAsync(response)).GetProperty("number").GetString()!);
                }
                else
                {
                    Assert.Equal(ErrorCodes.ChangedElsewhere, (await ReadJsonAsync(response)).GetProperty("code").GetString());
                }
            }

            Assert.NotEmpty(numbers);
            Assert.Equal(numbers.Count, numbers.Distinct().Count());
            Assert.Equal(numbers.Count, await CountInvoicesAsync(factory, provider));
        }
        finally
        {
            foreach (var response in responses)
            {
                response.Dispose();
            }
        }
    }

    // The race of the story: an Estimate and an Invoice for one Job at the same moment. Both take a number from the same
    // Provider row, so exactly one wins, never both, and the loser is told which document the Job has.
    [Fact]
    public async Task An_Estimate_and_an_Invoice_made_at_the_same_moment_for_one_Job_never_both_win()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);

        for (var round = 0; round < 5; round++)
        {
            var job = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));
            var jobId = job.GetProperty("id").GetGuid();
            var estimates = await CountEstimatesAsync(factory, provider);
            var invoices = await CountInvoicesAsync(factory, provider);

            var estimateTask = SendAsync(client, provider, HttpMethod.Post, EstimatesOf(jobId), ValidEstimateBody());
            var invoiceTask = SendAsync(client, provider, HttpMethod.Post, InvoicesOf(jobId), ValidEstimateBody());
            using var estimate = await estimateTask;
            using var invoice = await invoiceTask;

            var created = new[] { estimate, invoice }.Count(response => response.StatusCode == HttpStatusCode.Created);
            Assert.Equal(1, created);
            if (estimate.StatusCode == HttpStatusCode.Created)
            {
                Assert.Equal([("jobId", InvoiceErrorCodes.EstimateExists)], await AssertValidationFailedAsync(invoice));
            }
            else
            {
                Assert.Equal([("jobId", ErrorCodes.JobInvoiced)], await AssertValidationFailedAsync(estimate));
            }

            var read = await GetJobAsync(client, provider, jobId);
            Assert.NotEqual(read.GetProperty("estimate").ValueKind == JsonValueKind.Null, read.GetProperty("invoice").ValueKind == JsonValueKind.Null);
            Assert.Equal(
                estimates + invoices + 1,
                await CountEstimatesAsync(factory, provider) + await CountInvoicesAsync(factory, provider));
        }
    }

    [Fact]
    public async Task Delete_job_removes_a_Job_whose_only_document_is_a_direct_Invoice_with_its_items_and_the_number_is_never_reused()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, invoice) = await CreateDirectInvoiceAsync(client, provider);
        var job = await GetJobAsync(client, provider, jobId);
        Assert.Equal((true, true), (job.GetProperty("canBeDeleted").GetBoolean(), job.GetProperty("hasDraftDocuments").GetBoolean()));

        using (var deleted = await SendAsync(client, provider, HttpMethod.Delete, JobUrl(jobId)))
        {
            Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        }

        using (var gone = await SendAsync(client, provider, HttpMethod.Get, $"{InvoicesUrl}/{invoice.GetProperty("id").GetGuid()}"))
        {
            await AssertNotFoundProblemAsync(gone);
        }

        Assert.Equal((0, 0), (await CountInvoicesAsync(factory, provider), await CountInvoiceLineItemsAsync(factory, provider)));
        var (_, next) = await CreateDirectInvoiceAsync(client, provider);
        Assert.Equal("I-0002", next.GetProperty("number").GetString());
    }

    private static string InvoicesOf(Guid jobId) => $"{JobsUrl}/{jobId}/invoices";

    /// <summary>Makes a Job of the Provider and its Invoice with no Estimate; returns the Job id and the Invoice as the API answered.</summary>
    private static async Task<(Guid JobId, JsonElement Invoice)> CreateDirectInvoiceAsync(HttpClient client, SignedUpProvider provider)
    {
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));
        var jobId = created.GetProperty("id").GetGuid();
        using var response = await SendAsync(client, provider, HttpMethod.Post, InvoicesOf(jobId), ValidEstimateBody());
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (jobId, await ReadJsonAsync(response));
    }

    /// <summary>The Provider's last Invoice and Estimate numbers in the database, read past the API, so a refusal is proven to use no number.</summary>
    private static async Task AssertInvoiceAlreadyExistsAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal(ApiProblems.ContentType, response.Content.Headers.ContentType?.MediaType);
        Assert.Equal(ErrorCodes.InvoiceAlreadyExists, (await ReadJsonAsync(response)).GetProperty("code").GetString());
    }

    private static async Task<(int LastInvoiceNumber, int LastEstimateNumber)> LastNumbersAsync(ApiFactory factory, SignedUpProvider provider)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var invoice = await dbContext.Database
            .SqlQuery<int>($"SELECT LastInvoiceNumber AS [Value] FROM Providers WHERE Id = {provider.Id}")
            .SingleAsync();
        var estimate = await dbContext.Database
            .SqlQuery<int>($"SELECT LastEstimateNumber AS [Value] FROM Providers WHERE Id = {provider.Id}")
            .SingleAsync();
        return (invoice, estimate);
    }

    private static async Task<int> CountInvoiceLineItemsAsync(ApiFactory factory, SignedUpProvider provider)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        return await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database
            .SqlQuery<int>($"""
                SELECT COUNT(*) AS [Value]
                FROM InvoiceLineItems AS item JOIN Invoices AS invoice ON invoice.Id = item.InvoiceId
                WHERE invoice.ProviderId = {provider.Id}
                """)
            .SingleAsync();
    }
}