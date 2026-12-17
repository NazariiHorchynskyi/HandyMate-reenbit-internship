using System.Net;
using System.Text.Json;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// <c>GET /api/jobs</c> (Story 3.7, Design Note 3.7-T1): the Provider's local date and every Job with its next or last
/// Visit, with the isolation between Providers. The Jobs are made through <c>POST /api/jobs</c>, so their Visits are in the
/// future; the time rules are checked by the reader tests. The database tests run on the test SQL Server container
/// (<see cref="SqlServerTestDatabase"/>).
/// </summary>
public sealed partial class JobsControllerTests
{
    private static readonly string[] ListItemPropertyNames =
        ["address", "canceledOn", "customerName", "customerPhones", "description", "hasEstimate", "hasInvoice", "id", "lastVisit", "nextVisit", "paidOn", "status"];

    [Fact]
    public async Task List_with_no_Jobs_returns_200_no_store_today_in_the_Providers_time_zone_and_no_items()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using var response = await SendAsync(client, provider, HttpMethod.Get, JobsUrl);

        var list = await AssertOkNoStoreAsync(response);
        Assert.Equal(["items", "today"], PropertyNames(list));
        Assert.Equal(TodayIn(TimeZoneId, clock), list.GetProperty("today").GetString());
        Assert.Empty(list.GetProperty("items").EnumerateArray());
    }

    [Fact]
    public async Task List_returns_a_row_with_the_Job_the_Customer_and_the_next_Visit()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var customerId = await CreateCustomerAsync(client, provider, new
        {
            name = "Mary-Jane O'Brien",
            email = "mj@example.com",
            phones = TwoPhones,
        });
        var jobId = await CreateJobAsync(client, provider, new
        {
            customerId,
            address = "12 Main St, Apt #4",
            description = "Fix kitchen sink",
            visits = new object[]
            {
                Visit(Day(2, clock), "09:00:00", "10:00:00", "Replace the valve"),
                Visit(Day(1, clock), "08:00:00", "09:00:00", "Inspect the leak"),
            },
        });

        using var response = await SendAsync(client, provider, HttpMethod.Get, JobsUrl);

        var row = Assert.Single((await AssertOkNoStoreAsync(response)).GetProperty("items").EnumerateArray());
        Assert.Equal(ListItemPropertyNames, PropertyNames(row));
        Assert.Equal(jobId, row.GetProperty("id").GetGuid());
        Assert.Equal("Fix kitchen sink", row.GetProperty("description").GetString());
        Assert.Equal("Active", row.GetProperty("status").GetString());
        Assert.Equal("12 Main St, Apt #4", row.GetProperty("address").GetString());
        Assert.Equal("Mary-Jane O'Brien", row.GetProperty("customerName").GetString());
        Assert.Equal(["5553456789", "5552345678"], row.GetProperty("customerPhones").EnumerateArray().Select(phone => phone.GetString()));
        var next = row.GetProperty("nextVisit");
        Assert.Equal(["date", "endTime", "purpose", "startTime"], PropertyNames(next));
        Assert.Equal(Day(1, clock), next.GetProperty("date").GetString());
        Assert.Equal("08:00:00", next.GetProperty("startTime").GetString());
        Assert.Equal("09:00:00", next.GetProperty("endTime").GetString());
        Assert.Equal("Inspect the leak", next.GetProperty("purpose").GetString());
        Assert.Equal(JsonValueKind.Null, row.GetProperty("lastVisit").ValueKind);
        Assert.Equal(JsonValueKind.Null, row.GetProperty("paidOn").ValueKind);
        Assert.Equal(JsonValueKind.Null, row.GetProperty("canceledOn").ValueKind);
        Assert.False(row.GetProperty("hasEstimate").GetBoolean());
        Assert.False(row.GetProperty("hasInvoice").GetBoolean());
    }

    [Fact]
    public async Task List_returns_hasEstimate_true_while_the_Job_has_an_Estimate_and_false_again_after_the_Draft_is_deleted()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, estimate) = await CreateEstimateAsync(client, provider);

        using (var withEstimate = await SendAsync(client, provider, HttpMethod.Get, JobsUrl))
        {
            var row = Assert.Single((await AssertOkNoStoreAsync(withEstimate)).GetProperty("items").EnumerateArray());
            Assert.Equal(jobId, row.GetProperty("id").GetGuid());
            Assert.True(row.GetProperty("hasEstimate").GetBoolean());
        }

        using (var delete = await SendAsync(client, provider, HttpMethod.Delete, $"{EstimateUrl(estimate.GetProperty("id").GetGuid())}?version=0"))
        {
            Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);
        }

        using var afterDelete = await SendAsync(client, provider, HttpMethod.Get, JobsUrl);
        var freed = Assert.Single((await AssertOkNoStoreAsync(afterDelete)).GetProperty("items").EnumerateArray());
        Assert.False(freed.GetProperty("hasEstimate").GetBoolean());
    }

    [Fact]
    public async Task List_never_counts_another_Providers_Estimate()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var providerA = await SignUpWithTaxAsync(client);
        var providerB = await SignUpAsync(client);
        await CreateEstimateAsync(client, providerA);
        var jobOfB = await CreateJobWithVisitsAsync(client, providerB, Visit(Day(1, clock), "10:00:00", "11:00:00", "Replace the valve"));

        using var listB = await SendAsync(client, providerB, HttpMethod.Get, JobsUrl);

        var row = Assert.Single((await AssertOkNoStoreAsync(listB)).GetProperty("items").EnumerateArray());
        Assert.Equal(jobOfB.GetProperty("id").GetGuid(), row.GetProperty("id").GetGuid());
        Assert.False(row.GetProperty("hasEstimate").GetBoolean());
    }

    [Fact]
    public async Task List_returns_hasInvoice_true_for_a_Job_with_a_directly_made_Invoice_and_false_for_a_Job_with_only_an_Estimate()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (invoicedJobId, _) = await CreateDirectInvoiceAsync(client, provider);
        var (estimatedJobId, _) = await CreateEstimateAsync(client, provider);

        using var response = await SendAsync(client, provider, HttpMethod.Get, JobsUrl);

        var rows = (await AssertOkNoStoreAsync(response)).GetProperty("items").EnumerateArray().ToDictionary(row => row.GetProperty("id").GetGuid());
        Assert.True(rows[invoicedJobId].GetProperty("hasInvoice").GetBoolean());
        Assert.False(rows[invoicedJobId].GetProperty("hasEstimate").GetBoolean());
        Assert.False(rows[estimatedJobId].GetProperty("hasInvoice").GetBoolean());
        Assert.True(rows[estimatedJobId].GetProperty("hasEstimate").GetBoolean());
    }

    [Fact]
    public async Task List_returns_hasInvoice_false_again_once_the_Invoice_is_deleted()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, invoiceId) = await DirectInvoiceOfJobAsync(client, provider);

        using (var before = await SendAsync(client, provider, HttpMethod.Get, JobsUrl))
        {
            var row = Assert.Single((await AssertOkNoStoreAsync(before)).GetProperty("items").EnumerateArray());
            Assert.True(row.GetProperty("hasInvoice").GetBoolean());
        }

        using (var delete = await SendAsync(client, provider, HttpMethod.Delete, InvoiceDeleteUrl(invoiceId, 0)))
        {
            Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);
        }

        using var after = await SendAsync(client, provider, HttpMethod.Get, JobsUrl);

        var rowAfter = Assert.Single((await AssertOkNoStoreAsync(after)).GetProperty("items").EnumerateArray());
        Assert.Equal(jobId, rowAfter.GetProperty("id").GetGuid());
        Assert.False(rowAfter.GetProperty("hasInvoice").GetBoolean());
    }

    [Fact]
    public async Task List_never_counts_another_Providers_Invoice()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var providerA = await SignUpWithTaxAsync(client);
        var providerB = await SignUpAsync(client);
        await CreateDirectInvoiceAsync(client, providerA);
        var jobOfB = await CreateJobWithVisitsAsync(client, providerB, Visit(Day(1, clock), "10:00:00", "11:00:00", "Replace the valve"));

        using var listB = await SendAsync(client, providerB, HttpMethod.Get, JobsUrl);

        var row = Assert.Single((await AssertOkNoStoreAsync(listB)).GetProperty("items").EnumerateArray());
        Assert.Equal(jobOfB.GetProperty("id").GetGuid(), row.GetProperty("id").GetGuid());
        Assert.False(row.GetProperty("hasInvoice").GetBoolean());
    }

    [Fact]
    public async Task List_returns_a_null_address_and_no_phones_when_there_are_none()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        await CreateJobWithVisitsAsync(client, provider, Visit(Day(1, clock), "08:00:00", "09:00:00", "Inspect the leak"));

        using var response = await SendAsync(client, provider, HttpMethod.Get, JobsUrl);

        var row = Assert.Single((await AssertOkNoStoreAsync(response)).GetProperty("items").EnumerateArray());
        Assert.Equal(JsonValueKind.Null, row.GetProperty("address").ValueKind);
        Assert.Equal("Linda", row.GetProperty("customerName").GetString());
        Assert.Equal(JsonValueKind.Array, row.GetProperty("customerPhones").ValueKind);
        Assert.Empty(row.GetProperty("customerPhones").EnumerateArray());
    }

    [Fact]
    public async Task List_returns_canceledOn_for_a_Canceled_Job_and_paidOn_for_a_Completed_Job()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var canceled = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1, clock), "08:00:00", "09:00:00", "Inspect the leak"));
        var completed = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1, clock), "10:00:00", "11:00:00", "Replace the valve"));
        var canceledId = canceled.GetProperty("id").GetGuid();
        var completedId = completed.GetProperty("id").GetGuid();
        using (var cancel = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(canceledId), new { version = 0 }))
        {
            Assert.Equal(HttpStatusCode.OK, cancel.StatusCode);
        }

        await CompleteJobAsync(provider, completedId, new DateOnly(2026, 11, 26));

        using var response = await SendAsync(client, provider, HttpMethod.Get, JobsUrl);

        var rows = (await AssertOkNoStoreAsync(response)).GetProperty("items").EnumerateArray()
            .ToDictionary(row => row.GetProperty("id").GetGuid());
        Assert.Equal(2, rows.Count);
        Assert.Equal("Canceled", rows[canceledId].GetProperty("status").GetString());
        Assert.Equal(TodayIn(TimeZoneId, clock), rows[canceledId].GetProperty("canceledOn").GetString());
        Assert.Equal(JsonValueKind.Null, rows[canceledId].GetProperty("paidOn").ValueKind);
        Assert.Equal("Completed", rows[completedId].GetProperty("status").GetString());
        Assert.Equal("2026-11-26", rows[completedId].GetProperty("paidOn").GetString());
        Assert.Equal(JsonValueKind.Null, rows[completedId].GetProperty("canceledOn").ValueKind);
    }

    [Fact]
    public async Task List_returns_only_the_signed_in_Providers_own_Jobs()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var providerA = await SignUpAsync(client);
        var providerB = await SignUpAsync(client);
        await CreateJobWithVisitsAsync(client, providerA, Visit(Day(1, clock), "08:00:00", "09:00:00", "Inspect the leak"));

        using (var emptyB = await SendAsync(client, providerB, HttpMethod.Get, JobsUrl))
        {
            Assert.Empty((await AssertOkNoStoreAsync(emptyB)).GetProperty("items").EnumerateArray());
        }

        var jobOfB = await CreateJobWithVisitsAsync(client, providerB, Visit(Day(1, clock), "10:00:00", "11:00:00", "Replace the valve"));

        using var listB = await SendAsync(client, providerB, HttpMethod.Get, JobsUrl);
        var row = Assert.Single((await AssertOkNoStoreAsync(listB)).GetProperty("items").EnumerateArray());
        Assert.Equal(jobOfB.GetProperty("id").GetGuid(), row.GetProperty("id").GetGuid());
    }

    [Fact]
    public async Task List_without_a_token_returns_401()
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();

        using var response = await client.GetAsync(new Uri(JobsUrl, UriKind.Relative));

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(ErrorCodes.Unauthorized, problem.RootElement.GetProperty("code").GetString());
    }
}