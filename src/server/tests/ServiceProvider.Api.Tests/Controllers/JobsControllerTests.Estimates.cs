using System.Net;
using System.Text.Json;

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Jobs;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// <c>POST /api/jobs/{jobId}/estimates</c>, <c>GET /api/estimates/{id}</c> and the <c>estimate</c> summary of
/// <c>GET /api/jobs/{id}</c> (Story 4.1, Design Note 4.1-T1, section 2), with the isolation between Providers. They live in
/// this partial class because they share the Job helpers. The database tests run on the test SQL Server container.
/// </summary>
public sealed partial class JobsControllerTests
{
    private static readonly string[] EstimatePropertyNames =
        [
            "address", "company", "createdOn", "customerName", "customerPhone", "id", "items", "jobDescription", "jobId", "number",
            "status", "subtotal", "tax", "taxName", "taxRate", "total", "version",
        ];

    private static readonly string[] EstimateItemPropertyNames = ["id", "name", "quantity", "taxable", "type", "unitPrice"];

    private static readonly string[] EstimateSummaryPropertyNames = ["createdOn", "id", "number", "status", "total"];

    [Fact]
    public async Task CreateEstimate_returns_201_with_the_Draft_its_Location_and_the_read_returns_the_same_Estimate()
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

        using var created = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(jobId), new
        {
            items = new object[]
            {
                EstimateItem("  Valve ", 45m, "Material", true, 2),
                EstimateItem("Labor", 80.5m, "Service", false, 1),
            },
        });

        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        Assert.True(created.Headers.CacheControl?.NoStore);
        var estimate = await ReadJsonAsync(created);
        var estimateId = estimate.GetProperty("id").GetGuid();
        Assert.Equal($"/api/estimates/{estimateId}", created.Headers.Location?.AbsolutePath);
        Assert.Equal(EstimatePropertyNames, PropertyNames(estimate));
        Assert.Equal(jobId, estimate.GetProperty("jobId").GetGuid());
        Assert.Equal("E-0001", estimate.GetProperty("number").GetString());
        Assert.Equal("Draft", estimate.GetProperty("status").GetString());
        Assert.Equal(TodayIn(TimeZoneId, clock), estimate.GetProperty("createdOn").GetString());
        Assert.Equal("Mary-Jane O'Brien", estimate.GetProperty("customerName").GetString());
        Assert.Equal("5553456789", estimate.GetProperty("customerPhone").GetString());
        Assert.Equal("12 Main St, Apt #4", estimate.GetProperty("address").GetString());
        Assert.Equal("Fix kitchen sink", estimate.GetProperty("jobDescription").GetString());
        Assert.Equal(0, estimate.GetProperty("version").GetInt32());
        Assert.Equal(170.5m, estimate.GetProperty("subtotal").GetDecimal());
        Assert.Equal("Sales tax", estimate.GetProperty("taxName").GetString());
        Assert.Equal(8.25m, estimate.GetProperty("taxRate").GetDecimal());
        Assert.Equal(7.43m, estimate.GetProperty("tax").GetDecimal());
        Assert.Equal(177.93m, estimate.GetProperty("total").GetDecimal());
        var items = estimate.GetProperty("items").EnumerateArray().ToArray();
        Assert.Equal(["Valve", "Labor"], items.Select(item => item.GetProperty("name").GetString()));
        Assert.All(items, item => Assert.Equal(EstimateItemPropertyNames, PropertyNames(item)));
        Assert.Equal([45m, 80.5m], items.Select(item => item.GetProperty("unitPrice").GetDecimal()));
        Assert.Equal(["Material", "Service"], items.Select(item => item.GetProperty("type").GetString()));
        Assert.Equal([true, false], items.Select(item => item.GetProperty("taxable").GetBoolean()));
        Assert.Equal([2, 1], items.Select(item => item.GetProperty("quantity").GetInt32()));
        using var read = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(estimateId));
        Assert.Equal(estimate.ToString(), (await AssertOkNoStoreAsync(read)).ToString());
    }

    [Fact]
    public async Task The_Estimate_has_the_company_block_read_live_from_the_profile()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (_, estimate) = await CreateEstimateAsync(client, provider);
        var company = estimate.GetProperty("company");

        Assert.Equal(["address", "businessName", "logoUrl", "phones"], PropertyNames(company));
        Assert.Equal(JsonValueKind.Null, company.GetProperty("logoUrl").ValueKind);
        Assert.Equal(JsonValueKind.Null, company.GetProperty("businessName").ValueKind);
        Assert.Equal(JsonValueKind.Null, company.GetProperty("address").ValueKind);
        Assert.Empty(company.GetProperty("phones").EnumerateArray());

        using var onboarded = await SendAsync(client, provider, HttpMethod.Post, $"/api/providers/{provider.Id}/onboarding", new { businessName = "Acme Plumbing", phone = "5552345678" });
        Assert.True(onboarded.IsSuccessStatusCode, await onboarded.Content.ReadAsStringAsync());

        using var read = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(estimate.GetProperty("id").GetGuid()));
        var changed = (await AssertOkNoStoreAsync(read)).GetProperty("company");
        Assert.Equal("Acme Plumbing", changed.GetProperty("businessName").GetString());
        Assert.Equal(["5552345678"], changed.GetProperty("phones").EnumerateArray().Select(phone => phone.GetString()));
    }

    [Fact]
    public async Task The_Job_has_no_estimate_until_one_is_made_and_then_shows_its_summary_with_the_total_and_the_same_version()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var job = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1, clock), "09:00:00", "10:00:00", "Inspect the leak"));
        var jobId = job.GetProperty("id").GetGuid();
        Assert.Equal(JsonValueKind.Null, job.GetProperty("estimate").ValueKind);

        using var created = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(jobId), new
        {
            items = new object[] { EstimateItem("Valve", 45m, "Material", true, 2), EstimateItem("Labor", 80.5m, "Service", false, 1) },
        });
        var estimate = await ReadJsonAsync(created);

        var read = await GetJobAsync(client, provider, jobId);
        var summary = read.GetProperty("estimate");
        Assert.Equal(EstimateSummaryPropertyNames, PropertyNames(summary));
        Assert.Equal(estimate.GetProperty("id").GetGuid(), summary.GetProperty("id").GetGuid());
        Assert.Equal("E-0001", summary.GetProperty("number").GetString());
        Assert.Equal("Draft", summary.GetProperty("status").GetString());
        Assert.Equal(estimate.GetProperty("createdOn").GetString(), summary.GetProperty("createdOn").GetString());
        Assert.Equal(177.93m, summary.GetProperty("total").GetDecimal());
        Assert.Equal(job.GetProperty("version").GetInt32(), read.GetProperty("version").GetInt32());
    }

    // Taking a number raises the Provider's version, the same token the profile and Tax settings edits check (Design Note
    // 4.1-T1, decision A): a settings form read before the Estimate was made is refused once, and a form read again saves.
    [Fact]
    public async Task Making_an_Estimate_refuses_a_Tax_settings_save_made_from_the_older_version_and_accepts_one_read_again()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var profileUrl = $"/api/providers/{provider.Id}";
        int version;
        using (var before = await SendAsync(client, provider, HttpMethod.Get, profileUrl))
        {
            version = (await AssertOkNoStoreAsync(before)).GetProperty("version").GetInt32();
        }

        await CreateEstimateAsync(client, provider);

        using var stale = await SendAsync(client, provider, HttpMethod.Put, $"{profileUrl}/tax-and-time-zone", TaxBody(version));
        Assert.Equal(HttpStatusCode.Conflict, stale.StatusCode);
        Assert.Equal(ErrorCodes.ChangedElsewhere, (await ReadJsonAsync(stale)).GetProperty("code").GetString());

        using var after = await SendAsync(client, provider, HttpMethod.Get, profileUrl);
        var current = (await AssertOkNoStoreAsync(after)).GetProperty("version").GetInt32();
        Assert.Equal(version + 1, current);
        using var saved = await SendAsync(client, provider, HttpMethod.Put, $"{profileUrl}/tax-and-time-zone", TaxBody(current));
        Assert.Equal(HttpStatusCode.OK, saved.StatusCode);
    }

    [Fact]
    public async Task A_Taxable_item_with_no_tax_rate_returns_400_tax_rate_required_on_items_and_uses_no_number()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var job = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));
        var jobId = job.GetProperty("id").GetGuid();

        using var refused = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(jobId), ValidEstimateBody());

        Assert.Equal([("items", EstimateErrorCodes.TaxRateRequired)], await AssertValidationFailedAsync(refused));
        Assert.Equal(0, await CountEstimatesAsync(factory, provider));
        Assert.Equal(JsonValueKind.Null, (await GetJobAsync(client, provider, jobId)).GetProperty("estimate").ValueKind);

        await SetUpTaxAsync(client, provider, 8.25m);
        using var saved = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(jobId), ValidEstimateBody());

        Assert.Equal(HttpStatusCode.Created, saved.StatusCode);
        Assert.Equal("E-0001", (await ReadJsonAsync(saved)).GetProperty("number").GetString());
    }

    [Fact]
    public async Task A_tax_rate_set_back_to_0_percent_is_tax_rate_required_too()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        await SetUpTaxAsync(client, provider, 0m);
        var job = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));

        using var refused = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(job.GetProperty("id").GetGuid()), ValidEstimateBody());

        Assert.Equal([("items", EstimateErrorCodes.TaxRateRequired)], await AssertValidationFailedAsync(refused));
        Assert.Equal(0, await CountEstimatesAsync(factory, provider));
    }

    [Fact]
    public async Task No_Taxable_item_saves_with_no_tax_whether_a_rate_is_set_or_not()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var withRate = await SignUpWithTaxAsync(client);
        var withoutRate = await SignUpAsync(client);
        var body = new { items = new[] { EstimateItem("Labor", 80.5m, "Service", false, 3) } };

        foreach (var provider in new[] { withRate, withoutRate })
        {
            var job = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));
            using var response = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(job.GetProperty("id").GetGuid()), body);

            Assert.Equal(HttpStatusCode.Created, response.StatusCode);
            var estimate = await ReadJsonAsync(response);
            Assert.Equal(241.5m, estimate.GetProperty("subtotal").GetDecimal());
            Assert.Equal(JsonValueKind.Null, estimate.GetProperty("taxName").ValueKind);
            Assert.Equal(JsonValueKind.Null, estimate.GetProperty("taxRate").ValueKind);
            Assert.Equal(JsonValueKind.Null, estimate.GetProperty("tax").ValueKind);
            Assert.Equal(241.5m, estimate.GetProperty("total").GetDecimal());
        }
    }

    [Fact]
    public async Task Bad_item_fields_are_reported_without_the_tax_check_when_there_is_no_tax_rate()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var job = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));

        using var response = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(job.GetProperty("id").GetGuid()), new
        {
            items = new[] { EstimateItem("Valve", 45m, "Material", true, 2), EstimateItem("Tape", 2m, "Material", true, 0) },
        });

        Assert.Equal([("items[1].quantity", EstimateItemErrorCodes.QuantityOutOfRange)], await AssertValidationFailedAsync(response));
    }

    [Fact]
    public async Task A_Canceled_Job_and_a_Job_with_an_Estimate_are_refused_before_the_tax_rate_is_checked()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var canceled = await LockJobAsync(
            client, provider, await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak")), "Canceled");
        var (jobWithEstimate, _) = await CreateEstimateAsync(client, provider);
        await SetUpTaxAsync(client, provider, 0m);

        using var locked = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(canceled.GetProperty("id").GetGuid()), ValidEstimateBody());
        using var exists = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(jobWithEstimate), ValidEstimateBody());

        Assert.Equal([("jobId", ErrorCodes.JobLocked)], await AssertValidationFailedAsync(locked));
        await AssertEstimateAlreadyExistsAsync(exists);
    }

    [Fact]
    public async Task A_later_change_of_the_Tax_settings_changes_neither_the_Estimate_nor_the_Job_summary()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, estimate) = await CreateEstimateAsync(client, provider);
        var estimateId = estimate.GetProperty("id").GetGuid();

        await SetUpTaxAsync(client, provider, 20m);

        using var read = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(estimateId));
        var again = await AssertOkNoStoreAsync(read);
        Assert.Equal(estimate.ToString(), again.ToString());
        Assert.Equal(8.25m, again.GetProperty("taxRate").GetDecimal());
        var summary = (await GetJobAsync(client, provider, jobId)).GetProperty("estimate");
        Assert.Equal(again.GetProperty("total").GetDecimal(), summary.GetProperty("total").GetDecimal());
    }

    [Fact]
    public async Task Each_Provider_s_Estimate_uses_its_own_tax()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var first = await SignUpAsync(client);
        var second = await SignUpAsync(client);
        await SetUpTaxAsync(client, first, 5m, "State tax");
        await SetUpTaxAsync(client, second, 10m, "VAT");

        var (_, one) = await CreateEstimateAsync(client, first);
        var (_, two) = await CreateEstimateAsync(client, second);

        Assert.Equal(("State tax", 5m, 4.5m, 94.5m), TaxOf(one));
        Assert.Equal(("VAT", 10m, 9m, 99m), TaxOf(two));
    }

    [Fact]
    public async Task The_largest_Estimate_at_a_rate_of_100_percent_is_saved_and_read_back_exactly()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        await SetUpTaxAsync(client, provider, 100m);
        var job = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));
        var jobId = job.GetProperty("id").GetGuid();

        using var created = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(jobId), new
        {
            items = Enumerable.Range(0, 20).Select(_ => EstimateItem("Valve", 999_999.99m, "Material", true, 999)).ToArray(),
        });

        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var estimate = await ReadJsonAsync(created);
        Assert.Equal(19_979_999_800.20m, estimate.GetProperty("subtotal").GetDecimal());
        Assert.Equal(19_979_999_800.20m, estimate.GetProperty("tax").GetDecimal());
        Assert.Equal(39_959_999_600.40m, estimate.GetProperty("total").GetDecimal());
        using var read = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(estimate.GetProperty("id").GetGuid()));
        Assert.Equal(estimate.ToString(), (await AssertOkNoStoreAsync(read)).ToString());
        var summary = (await GetJobAsync(client, provider, jobId)).GetProperty("estimate");
        Assert.Equal(39_959_999_600.40m, summary.GetProperty("total").GetDecimal());
    }

    private static (string Name, decimal Rate, decimal Tax, decimal Total) TaxOf(JsonElement estimate) =>
        (estimate.GetProperty("taxName").GetString()!, estimate.GetProperty("taxRate").GetDecimal(), estimate.GetProperty("tax").GetDecimal(), estimate.GetProperty("total").GetDecimal());

    /// <summary>Signs up a Provider and sets up its Tax settings (Sales tax, 8.25%) so that Taxable Line items are accepted.</summary>
    private static async Task<SignedUpProvider> SignUpWithTaxAsync(HttpClient client)
    {
        var provider = await SignUpAsync(client);
        await SetUpTaxAsync(client, provider, 8.25m);
        return provider;
    }

    private static async Task SetUpTaxAsync(HttpClient client, SignedUpProvider provider, decimal rate, string name = "Sales tax")
    {
        var profileUrl = $"/api/providers/{provider.Id}";
        int version;
        using (var before = await SendAsync(client, provider, HttpMethod.Get, profileUrl))
        {
            version = (await AssertOkNoStoreAsync(before)).GetProperty("version").GetInt32();
        }

        using var saved = await SendAsync(
            client, provider, HttpMethod.Put, $"{profileUrl}/tax-and-time-zone", new { taxName = rate == 0m ? null : name, taxRate = rate, timeZoneId = TimeZoneId, version });
        Assert.Equal(HttpStatusCode.OK, saved.StatusCode);
    }

    private static object TaxBody(int version) => new { taxName = "Sales tax", taxRate = 8.25m, timeZoneId = TimeZoneId, version };

    [Fact]
    public async Task The_next_Estimate_of_the_Provider_is_E_0002()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);

        var (_, first) = await CreateEstimateAsync(client, provider);
        var (_, second) = await CreateEstimateAsync(client, provider);

        Assert.Equal("E-0001", first.GetProperty("number").GetString());
        Assert.Equal("E-0002", second.GetProperty("number").GetString());
    }

    [Fact]
    public async Task Each_Provider_counts_its_own_numbers()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var first = await SignUpWithTaxAsync(client);
        var second = await SignUpWithTaxAsync(client);

        var (_, one) = await CreateEstimateAsync(client, first);
        var (_, two) = await CreateEstimateAsync(client, second);

        Assert.Equal("E-0001", one.GetProperty("number").GetString());
        Assert.Equal("E-0001", two.GetProperty("number").GetString());
    }

    [Fact]
    public async Task A_second_Estimate_for_the_same_Job_returns_409_estimate_already_exists_and_saves_nothing()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, _) = await CreateEstimateAsync(client, provider);

        using var again = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(jobId), ValidEstimateBody());

        await AssertEstimateAlreadyExistsAsync(again);
        Assert.Equal(1, await CountEstimatesAsync(factory, provider));
        var (_, next) = await CreateEstimateAsync(client, provider);
        Assert.Equal("E-0002", next.GetProperty("number").GetString());
    }

    [Fact]
    public async Task A_double_tap_makes_exactly_one_Estimate_and_the_other_tap_is_already_exists()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));
        var jobId = created.GetProperty("id").GetGuid();

        var responses = await Task.WhenAll(Enumerable.Range(0, 2).Select(_ =>
            SendAsync(client, provider, HttpMethod.Post, EstimatesOf(jobId), ValidEstimateBody())));

        try
        {
            Assert.Equal([HttpStatusCode.Created, HttpStatusCode.Conflict], responses.Select(response => response.StatusCode).Order());
            await AssertEstimateAlreadyExistsAsync(responses.Single(response => response.StatusCode == HttpStatusCode.Conflict));
            Assert.Equal(1, await CountEstimatesAsync(factory, provider));
        }
        finally
        {
            foreach (var response in responses)
            {
                response.Dispose();
            }
        }
    }

    [Fact]
    public async Task Parallel_Estimates_for_different_Jobs_never_repeat_a_number()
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
            SendAsync(client, provider, HttpMethod.Post, EstimatesOf(jobId), ValidEstimateBody())));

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
            Assert.Equal(numbers.Count, await CountEstimatesAsync(factory, provider));
        }
        finally
        {
            foreach (var response in responses)
            {
                response.Dispose();
            }
        }
    }

    [Theory]
    [InlineData("Canceled", "job.locked")]
    [InlineData("Completed", "job.completed_locked")]
    public async Task A_locked_Job_returns_400_on_jobId_and_saves_nothing(string status, string code)
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));
        var locked = await LockJobAsync(client, provider, created, status);

        using var response = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(locked.GetProperty("id").GetGuid()), ValidEstimateBody());

        Assert.Equal([("jobId", code)], await AssertValidationFailedAsync(response));
        Assert.Equal(0, await CountEstimatesAsync(factory, provider));
        var (_, estimate) = await CreateEstimateAsync(client, provider);
        Assert.Equal("E-0001", estimate.GetProperty("number").GetString());
    }

    [Fact]
    public async Task The_lock_is_answered_before_the_items_and_the_existing_Estimate_after_the_lock()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));
        var jobId = created.GetProperty("id").GetGuid();
        using (var estimate = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(jobId), ValidEstimateBody()))
        {
            Assert.Equal(HttpStatusCode.Created, estimate.StatusCode);
        }

        // Canceled with its Estimate: the lock comes first, then the existing Estimate, then the items.
        using (var canceled = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version = 0 }))
        {
            Assert.Equal(HttpStatusCode.OK, canceled.StatusCode);
        }

        using var locked = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(jobId), new { items = Array.Empty<object>() });
        Assert.Equal([("jobId", ErrorCodes.JobLocked)], await AssertValidationFailedAsync(locked));

        using (var moved = await SendAsync(client, provider, HttpMethod.Post, MoveToActiveUrl(jobId), new { version = 1 }))
        {
            Assert.Equal(HttpStatusCode.OK, moved.StatusCode);
        }

        using var exists = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(jobId), new { items = Array.Empty<object>() });
        await AssertEstimateAlreadyExistsAsync(exists);
    }

    // Design Note 4.5-T1: a Job with an Invoice takes no new Estimate. The port is swapped for one the test sets.
    [Fact]
    public async Task A_Job_with_an_Invoice_returns_400_invoice_exists_on_jobId_saves_nothing_and_uses_no_number()
    {
        var invoices = new SettableJobInvoiceReader { HasInvoice = true };
        using var factory = await InvoiceFactoryAsync(invoices);
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));
        var jobId = created.GetProperty("id").GetGuid();

        using var response = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(jobId), ValidEstimateBody());

        Assert.Equal([("jobId", "estimate.invoice_exists")], await AssertValidationFailedAsync(response));
        Assert.Equal([jobId], invoices.Asked);
        Assert.Equal(0, await CountEstimatesAsync(factory, provider));
        Assert.Equal(0, await CountLineItemsAsync(factory, provider));
        invoices.HasInvoice = false;
        using var saved = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(jobId), ValidEstimateBody());
        Assert.Equal(HttpStatusCode.Created, saved.StatusCode);
        Assert.Equal("E-0001", (await ReadJsonAsync(saved)).GetProperty("number").GetString());
    }

    [Theory]
    [InlineData("Canceled", "job.locked")]
    [InlineData("Completed", "job.completed_locked")]
    public async Task A_locked_Job_with_an_Invoice_returns_its_lock_code_and_the_Invoice_is_not_asked(string status, string code)
    {
        var invoices = new SettableJobInvoiceReader { HasInvoice = true };
        using var factory = await InvoiceFactoryAsync(invoices);
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));
        var locked = await LockJobAsync(client, provider, created, status);

        using var response = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(locked.GetProperty("id").GetGuid()), ValidEstimateBody());

        Assert.Equal([("jobId", code)], await AssertValidationFailedAsync(response));
        Assert.Empty(invoices.Asked);
        Assert.Equal(0, await CountEstimatesAsync(factory, provider));
    }

    [Fact]
    public async Task A_Job_with_an_Estimate_and_an_Invoice_returns_409_estimate_already_exists()
    {
        var invoices = new SettableJobInvoiceReader();
        using var factory = await InvoiceFactoryAsync(invoices);
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, _) = await CreateEstimateAsync(client, provider);
        invoices.HasInvoice = true;

        using var response = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(jobId), ValidEstimateBody());

        await AssertEstimateAlreadyExistsAsync(response);
        Assert.Equal(1, await CountEstimatesAsync(factory, provider));
    }

    [Fact]
    public async Task The_Invoice_is_answered_before_the_items_and_the_tax_rate()
    {
        var invoices = new SettableJobInvoiceReader { HasInvoice = true };
        using var factory = await InvoiceFactoryAsync(invoices);
        using var client = factory.CreateClient();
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

            Assert.Equal([("jobId", "estimate.invoice_exists")], await AssertValidationFailedAsync(response));
        }

        Assert.Equal(0, await CountEstimatesAsync(factory, provider));
    }

    [Fact]
    public async Task Another_Providers_Job_with_an_Invoice_returns_404_and_the_Invoice_is_not_asked()
    {
        var invoices = new SettableJobInvoiceReader { HasInvoice = true };
        using var factory = await InvoiceFactoryAsync(invoices);
        using var client = factory.CreateClient();
        var owner = await SignUpWithTaxAsync(client);
        var other = await SignUpWithTaxAsync(client);
        var created = await CreateJobWithVisitsAsync(client, owner, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));

        using var foreign = await SendAsync(client, other, HttpMethod.Post, EstimatesOf(created.GetProperty("id").GetGuid()), ValidEstimateBody());

        await AssertNotFoundProblemAsync(foreign);
        Assert.Empty(invoices.Asked);
    }

    [Theory]
    [InlineData("missing")]
    [InlineData("null")]
    [InlineData("empty")]
    public async Task No_Line_item_returns_400_estimate_items_required_on_items_and_saves_nothing(string kind)
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));
        object body = kind switch
        {
            "missing" => new { },
            "null" => new { items = (object[]?)null },
            _ => new { items = Array.Empty<object>() },
        };

        using var response = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(created.GetProperty("id").GetGuid()), body);

        Assert.Equal([("items", ErrorCodes.EstimateItemsRequired)], await AssertValidationFailedAsync(response));
        Assert.Equal(0, await CountEstimatesAsync(factory, provider));
    }

    [Fact]
    public async Task Every_bad_Line_item_field_is_reported_at_once_each_on_items_i_field_and_nothing_is_saved()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));

        using var response = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(created.GetProperty("id").GetGuid()), new
        {
            items = new object?[]
            {
                EstimateItem("Valve", 45m, "Material", true, 2),
                new { name = " ", unitPrice = -1, type = "Service", taxable = true, quantity = 0 },
                new { name = new string('a', 101), unitPrice = 1.005m, taxable = false },
                new { name = "Line\nbreak", unitPrice = 1000000, type = "Material", taxable = true, quantity = 1 },
            },
        });

        Assert.Equal(
            [
                ("items[1].name", EstimateItemErrorCodes.NameRequired),
                ("items[1].unitPrice", EstimateItemErrorCodes.PriceOutOfRange),
                ("items[1].quantity", EstimateItemErrorCodes.QuantityOutOfRange),
                ("items[2].name", EstimateItemErrorCodes.NameTooLong),
                ("items[2].unitPrice", EstimateItemErrorCodes.PriceOutOfRange),
                ("items[2].type", EstimateItemErrorCodes.TypeRequired),
                ("items[2].quantity", EstimateItemErrorCodes.QuantityRequired),
                ("items[3].name", EstimateItemErrorCodes.NameInvalid),
                ("items[3].unitPrice", EstimateItemErrorCodes.PriceOutOfRange),
            ],
            await AssertValidationFailedAsync(response));
        Assert.Equal(0, await CountEstimatesAsync(factory, provider));
    }

    [Fact]
    public async Task A_missing_price_or_tax_flag_is_a_field_error_and_a_null_item_has_every_field_missing()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));

        using var response = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(created.GetProperty("id").GetGuid()), new
        {
            items = new object?[] { new { name = "Valve", type = "Material", quantity = 1 }, null },
        });

        Assert.Equal(
            [
                ("items[0].unitPrice", EstimateItemErrorCodes.PriceRequired),
                ("items[0].taxable", EstimateItemErrorCodes.TaxableRequired),
                ("items[1].name", EstimateItemErrorCodes.NameRequired),
                ("items[1].unitPrice", EstimateItemErrorCodes.PriceRequired),
                ("items[1].type", EstimateItemErrorCodes.TypeRequired),
                ("items[1].taxable", EstimateItemErrorCodes.TaxableRequired),
                ("items[1].quantity", EstimateItemErrorCodes.QuantityRequired),
            ],
            await AssertValidationFailedAsync(response));
    }

    [Fact]
    public async Task Twenty_Line_items_return_201_and_are_all_saved()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));

        using var response = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(created.GetProperty("id").GetGuid()), new
        {
            items = Enumerable.Range(1, 20).Select(index => EstimateItem($"Item {index}", 10m, "Service", false, 1)).ToArray(),
        });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var items = (await ReadJsonAsync(response)).GetProperty("items").EnumerateArray().ToArray();
        Assert.Equal(Enumerable.Range(1, 20).Select(index => $"Item {index}"), items.Select(item => item.GetProperty("name").GetString()));
        Assert.Equal(20, await CountLineItemsAsync(factory, provider));
    }

    [Fact]
    public async Task More_than_20_Line_items_return_400_only_too_many_items_on_items_and_save_nothing()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));
        object?[] items =
        [
            new { name = " ", unitPrice = -1, type = "Service", taxable = true, quantity = 0 },
            null,
            .. Enumerable.Range(0, 19).Select(_ => EstimateItem("Valve", 45m, "Material", true, 2)),
        ];

        using var response = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(created.GetProperty("id").GetGuid()), new { items });

        Assert.Equal([("items", EstimateErrorCodes.TooManyItems)], await AssertValidationFailedAsync(response));
        Assert.Equal(0, await CountEstimatesAsync(factory, provider));
        var (_, estimate) = await CreateEstimateAsync(client, provider);
        Assert.Equal("E-0001", estimate.GetProperty("number").GetString());
    }

    [Fact]
    public async Task A_quantity_of_999_is_saved_and_one_of_1000_or_0_is_out_of_range_on_items_i_quantity()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var refusedJob = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));
        var savedJob = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));

        using var refused = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(refusedJob.GetProperty("id").GetGuid()), new
        {
            items = new[]
            {
                EstimateItem("Valve", 45m, "Material", true, 999),
                EstimateItem("Labor", 80m, "Service", false, 1000),
                EstimateItem("Tape", 2m, "Material", true, 0),
            },
        });

        Assert.Equal(
            [
                ("items[1].quantity", EstimateItemErrorCodes.QuantityOutOfRange),
                ("items[2].quantity", EstimateItemErrorCodes.QuantityOutOfRange),
            ],
            await AssertValidationFailedAsync(refused));
        Assert.Equal(0, await CountEstimatesAsync(factory, provider));

        using var saved = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(savedJob.GetProperty("id").GetGuid()), new
        {
            items = new[] { EstimateItem("Valve", 45m, "Material", true, 999) },
        });

        Assert.Equal(HttpStatusCode.Created, saved.StatusCode);
        var estimate = await ReadJsonAsync(saved);
        Assert.Equal(999, Assert.Single(estimate.GetProperty("items").EnumerateArray()).GetProperty("quantity").GetInt32());
        Assert.Equal("E-0001", estimate.GetProperty("number").GetString());
    }

    [Fact]
    public async Task More_than_20_Line_items_on_a_Canceled_Job_is_job_locked_and_on_a_Job_with_an_Estimate_is_409()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var tooMany = new { items = Enumerable.Range(0, 21).Select(_ => EstimateItem("Valve", 45m, "Material", true, 2)).ToArray() };
        var canceled = await LockJobAsync(
            client, provider, await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak")), "Canceled");
        var (jobWithEstimate, _) = await CreateEstimateAsync(client, provider);

        using var locked = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(canceled.GetProperty("id").GetGuid()), tooMany);
        using var exists = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(jobWithEstimate), tooMany);

        Assert.Equal([("jobId", ErrorCodes.JobLocked)], await AssertValidationFailedAsync(locked));
        await AssertEstimateAlreadyExistsAsync(exists);
        Assert.Equal(1, await CountEstimatesAsync(factory, provider));
    }

    [Theory]
    [InlineData("""{"items":[{"name":"Valve","unitPrice":45,"type":"Hours","taxable":true,"quantity":1}]}""")]
    [InlineData("""{"items":[{"name":"Valve","unitPrice":"45","type":"Material","taxable":true,"quantity":1}]}""")]
    [InlineData("""{"items":[{"name":"Valve","unitPrice":45,"type":"Material","taxable":true,"quantity":"2"}]}""")]
    [InlineData("""{"items":[{"name":"Valve","unitPrice":45,"type":"Material","taxable":true,"quantity":1.5}]}""")]
    [InlineData("""{"items":[{"name":"Valve","unitPrice":45,"type":"Material","taxable":"yes","quantity":1}]}""")]
    [InlineData("""{"items":[{"name":"Valve","unitPrice":45,"type":"Material","taxable":true,"quantity":3000000000}]}""")]
    public async Task An_unreadable_Line_item_returns_400_validation_failed_without_field_errors(string json)
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));
        using var request = new HttpRequestMessage(HttpMethod.Post, EstimatesOf(created.GetProperty("id").GetGuid()))
        {
            Content = new StringContent(json, System.Text.Encoding.UTF8, "application/json"),
        };
        request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", provider.AccessToken);

        using var response = await client.SendAsync(request);

        await AssertUnreadableBodyAsync(response);
        Assert.Equal(0, await CountEstimatesAsync(factory, provider));
    }

    // The test server does not enforce [RequestSizeLimit] (Kestrel does), so this test runs the API on Kestrel.
    [Fact]
    public async Task A_create_body_over_the_size_limit_returns_400_validation_failed_without_field_errors_and_saves_nothing()
    {
        using var factory = await DatabaseFactoryAsync();
        factory.UseKestrel(0);
        factory.StartServer();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));
        var json = JsonSerializer.Serialize(new { items = new[] { EstimateItem(new string('a', 65 * 1024), 45m, "Material", true, 2) } });
        using var request = new HttpRequestMessage(HttpMethod.Post, EstimatesOf(created.GetProperty("id").GetGuid()))
        {
            Content = new StringContent(json, System.Text.Encoding.UTF8, "application/json"),
        };
        request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", provider.AccessToken);

        using var response = await client.SendAsync(request);

        await AssertUnreadableBodyAsync(response);
        Assert.Equal(0, await CountEstimatesAsync(factory, provider));
    }

    [Fact]
    public async Task Another_Providers_Job_and_a_missing_Job_return_the_same_404_and_save_nothing()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var owner = await SignUpWithTaxAsync(client);
        var other = await SignUpWithTaxAsync(client);
        var created = await CreateJobWithVisitsAsync(client, owner, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));

        using var foreign = await SendAsync(client, other, HttpMethod.Post, EstimatesOf(created.GetProperty("id").GetGuid()), ValidEstimateBody());
        using var missing = await SendAsync(client, other, HttpMethod.Post, EstimatesOf(Guid.NewGuid()), ValidEstimateBody());

        Assert.Equal(await AssertNotFoundProblemAsync(missing), await AssertNotFoundProblemAsync(foreign));
        Assert.Equal(0, await CountEstimatesAsync(factory, owner));
        Assert.Equal(0, await CountEstimatesAsync(factory, other));
    }

    [Fact]
    public async Task Another_Providers_Estimate_and_a_missing_one_return_the_same_404_and_do_not_show_the_Job_summary()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var owner = await SignUpWithTaxAsync(client);
        var other = await SignUpWithTaxAsync(client);
        var (jobId, estimate) = await CreateEstimateAsync(client, owner);

        using var foreign = await SendAsync(client, other, HttpMethod.Get, EstimateUrl(estimate.GetProperty("id").GetGuid()));
        using var missing = await SendAsync(client, other, HttpMethod.Get, EstimateUrl(Guid.NewGuid()));
        using var foreignJob = await SendAsync(client, other, HttpMethod.Get, $"{JobsUrl}/{jobId}");

        Assert.Equal(await AssertNotFoundProblemAsync(missing), await AssertNotFoundProblemAsync(foreign));
        await AssertNotFoundProblemAsync(foreignJob);
    }

    [Fact]
    public async Task Cancel_and_Move_to_Active_change_the_Estimate_status_and_the_Line_items_stay()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, estimate) = await CreateEstimateAsync(client, provider);
        var estimateId = estimate.GetProperty("id").GetGuid();

        using (var canceled = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version = 0 }))
        {
            var job = await AssertOkNoStoreAsync(canceled);
            Assert.Equal("Canceled", job.GetProperty("estimate").GetProperty("status").GetString());
            Assert.Equal(1, job.GetProperty("version").GetInt32());
        }

        using (var read = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(estimateId)))
        {
            var canceledEstimate = await AssertOkNoStoreAsync(read);
            Assert.Equal("Canceled", canceledEstimate.GetProperty("status").GetString());
            Assert.Equal(estimate.GetProperty("items").ToString(), canceledEstimate.GetProperty("items").ToString());
        }

        using (var moved = await SendAsync(client, provider, HttpMethod.Post, MoveToActiveUrl(jobId), new { version = 1 }))
        {
            var job = await AssertOkNoStoreAsync(moved);
            Assert.Equal("Draft", job.GetProperty("estimate").GetProperty("status").GetString());
            Assert.Equal("E-0001", job.GetProperty("estimate").GetProperty("number").GetString());
            Assert.Equal(2, job.GetProperty("version").GetInt32());
        }

        using var again = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(estimateId));
        Assert.Equal("Draft", (await AssertOkNoStoreAsync(again)).GetProperty("status").GetString());
    }

    [Fact]
    public async Task The_Estimate_endpoints_require_a_token_and_a_job_with_an_Estimate_still_adds_Visits()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, _) = await CreateEstimateAsync(client, provider);

        using var post = await client.PostAsync(EstimatesOf(jobId), new StringContent("{}", System.Text.Encoding.UTF8, "application/json"));
        using var get = await client.GetAsync(EstimateUrl(Guid.NewGuid()));
        using var visit = await SendAsync(client, provider, HttpMethod.Post, VisitsUrl(jobId), Visit(Day(2), "09:00:00", "10:00:00", "Fit the new tap"));

        Assert.Equal(HttpStatusCode.Unauthorized, post.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, get.StatusCode);
        Assert.Equal(HttpStatusCode.Created, visit.StatusCode);
        Assert.Equal("E-0001", (await GetJobAsync(client, provider, jobId)).GetProperty("estimate").GetProperty("number").GetString());
    }

    private static string EstimatesOf(Guid jobId) => $"{JobsUrl}/{jobId}/estimates";

    private static string EstimateUrl(Guid estimateId) => $"/api/estimates/{estimateId}";

    private static object EstimateItem(string name, decimal unitPrice, string type, bool taxable, int quantity) =>
        new { name, unitPrice, type, taxable, quantity };

    private static object ValidEstimateBody() => new { items = new[] { EstimateItem("Valve", 45m, "Material", true, 2) } };

    /// <summary>A valid body with no Taxable item, so it saves for a Provider that has not set up a tax rate.</summary>
    private static object UntaxedEstimateBody() => new { items = new[] { EstimateItem("Valve", 45m, "Material", false, 2) } };

    /// <summary>Makes a Customer, a Job and its Estimate of the Provider; returns the Job id and the Estimate as the API answered.</summary>
    private static async Task<(Guid JobId, JsonElement Estimate)> CreateEstimateAsync(HttpClient client, SignedUpProvider provider)
    {
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));
        var jobId = created.GetProperty("id").GetGuid();
        using var response = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(jobId), ValidEstimateBody());
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (jobId, await ReadJsonAsync(response));
    }

    /// <summary>The Provider's Estimates in the database, read past the API, so a refused create is proven to save nothing.</summary>
    private static async Task<int> CountEstimatesAsync(ApiFactory factory, SignedUpProvider provider)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        return await dbContext.Database
            .SqlQuery<int>($"SELECT COUNT(*) AS [Value] FROM Estimates WHERE ProviderId = {provider.Id}")
            .SingleAsync();
    }

    /// <summary>The Line items of the Provider's Estimates in the database, read past the API.</summary>
    private static async Task<int> CountLineItemsAsync(ApiFactory factory, SignedUpProvider provider)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        return await dbContext.Database
            .SqlQuery<int>($"""
                SELECT COUNT(*) AS [Value]
                FROM EstimateLineItems AS item JOIN Estimates AS estimate ON estimate.Id = item.EstimateId
                WHERE estimate.ProviderId = {provider.Id}
                """)
            .SingleAsync();
    }

    /// <summary>The database factory with the Invoice port swapped for <paramref name="invoices"/> (Design Note 4.5-T1).</summary>
    private static async Task<ApiFactory> InvoiceFactoryAsync(SettableJobInvoiceReader invoices) => new(
        connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(),
        configureServices: services => services.AddSingleton<IJobInvoiceReader>(invoices));

    private static async Task AssertEstimateAlreadyExistsAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal(ApiProblems.ContentType, response.Content.Headers.ContentType?.MediaType);
        Assert.Equal(ErrorCodes.EstimateAlreadyExists, (await ReadJsonAsync(response)).GetProperty("code").GetString());
    }

    /// <summary>Stands in for the Invoice port until Epic 5: answers <see cref="HasInvoice"/> and records the Jobs asked about.</summary>
    private sealed class SettableJobInvoiceReader : IJobInvoiceReader
    {
        private readonly List<Guid> _asked = [];

        public bool HasInvoice { get; set; }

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