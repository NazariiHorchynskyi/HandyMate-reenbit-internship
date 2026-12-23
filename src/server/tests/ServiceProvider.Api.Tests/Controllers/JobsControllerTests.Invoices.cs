using System.Globalization;
using System.Net;
using System.Text.Json;

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Infrastructure.Persistence;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// The Invoice made when the Customer approves the Estimate, through real HTTP and SQL Server (Story 5.1, Design Note 5.1-T1):
/// a copy of the Estimate, the Provider's own numbers, the Provider's day, nothing for a refused answer, one Invoice for two
/// approvals at once and for an approval after Cancel and Move to Active (decision 1), and Delete job with it (decision 3).
/// </summary>
public sealed partial class JobsControllerTests
{
    private const string InvoicesUrl = "/api/invoices";
    private static readonly string[] CustomerPhone = ["(555) 234-5678"];
    private static readonly string[] NewCustomerPhone = ["(555) 987-6543"];

    public static TheoryData<string> NoInvoiceAnswers => new() { "reject", "already answered", "stale version", "canceled", "expired link" };

    [Fact]
    public async Task Approving_a_Draft_makes_the_Pending_Invoice_a_copy_of_the_Estimate_on_the_Job_and_by_its_id_whose_items_and_money_later_changes_dont_touch()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var customerId = await CreateCustomerAsync(client, provider, new
        {
            name = "Test Customer",
            email = "customer@example.com",
            phones = CustomerPhone,
            addresses = new object[] { new { text = "12 Main St", label = "Home" } },
        });
        var (jobId, estimateId, token) = await LinkedEstimateAsync(client, provider, TwoItemsBody(), customerId, "12 Main St");
        Assert.Equal(JsonValueKind.Null, (await GetJobAsync(client, provider, jobId)).GetProperty("invoice").ValueKind);

        using (var approved = await AnswerFromLinkAsync(client, token, ApproveRoute, version: 0))
        {
            Assert.Equal(HttpStatusCode.OK, approved.StatusCode);
        }

        var estimate = await GetOkAsync(client, provider, EstimateUrl(estimateId));
        var summary = (await GetJobAsync(client, provider, jobId)).GetProperty("invoice");
        Assert.Equal(
            ("I-0001", "Pending", estimate.GetProperty("approvedOn").GetString(), estimate.GetProperty("total").GetDecimal(), 0),
            (summary.GetProperty("number").GetString(), summary.GetProperty("status").GetString(), summary.GetProperty("createdOn").GetString(), summary.GetProperty("total").GetDecimal(), summary.GetProperty("version").GetInt32()));
        var invoiceUrl = $"{InvoicesUrl}/{summary.GetProperty("id").GetGuid()}";
        var invoice = await GetOkAsync(client, provider, invoiceUrl);
        Assert.Equal(
            ["address", "company", "createdOn", "customerComment", "customerName", "customerPhone", "id", "items", "jobDescription", "jobId", "link", "linkExpiresAt", "number", "paidOn", "paymentMethod", "rejectedOn", "status", "subtotal", "tax", "taxName", "taxRate", "total", "version"],
            PropertyNames(invoice));
        Assert.Equal(jobId, invoice.GetProperty("jobId").GetGuid());
        foreach (var name in new[] { "customerName", "customerPhone", "address", "subtotal", "taxName", "taxRate", "tax", "total" })
        {
            Assert.Equal(estimate.GetProperty(name).GetRawText(), invoice.GetProperty(name).GetRawText());
        }

        Assert.Equal(ItemsOf(estimate), ItemsOf(invoice));
        Assert.Equal(
            ("Test Customer", "5552345678", "12 Main St", "Sales tax", 2),
            (invoice.GetProperty("customerName").GetString(), invoice.GetProperty("customerPhone").GetString(), invoice.GetProperty("address").GetString(), invoice.GetProperty("taxName").GetString(), invoice.GetProperty("items").GetArrayLength()));

        // Later changes to Settings, My Items and the Customer: the Invoice keeps its items and money, and shows the Customer as they
        // are now while it is Pending (BUG-054); the Approved Estimate keeps the Customer of the approval.
        await SetUpTaxAsync(client, provider, 9.5m);
        await ChangeMyItemPriceAsync(client, provider);
        using (var customer = await SendAsync(client, provider, HttpMethod.Put, $"{CustomersUrl}/{customerId}", new
        {
            name = "Renamed Customer",
            email = "customer@example.com",
            phones = NewCustomerPhone,
            addresses = new object[] { new { text = "99 Oak Ave", label = "Home" } },
            version = 0,
        }))
        {
            Assert.Equal(HttpStatusCode.OK, customer.StatusCode);
        }

        var later = await GetOkAsync(client, provider, invoiceUrl);
        Assert.Equal(("Renamed Customer", "5559876543"), (later.GetProperty("customerName").GetString(), later.GetProperty("customerPhone").GetString()));
        // The new name and phone are a new version of it, so the Customer's open page is told.
        Assert.Equal(invoice.GetProperty("version").GetInt32() + 1, later.GetProperty("version").GetInt32());
        foreach (var name in PropertyNames(invoice).Except(["customerName", "customerPhone", "version"]))
        {
            Assert.Equal(invoice.GetProperty(name).GetRawText(), later.GetProperty(name).GetRawText());
        }

        Assert.Equal(estimate.ToString(), (await GetOkAsync(client, provider, EstimateUrl(estimateId))).ToString());

        var stranger = await SignUpAsync(client);
        using (var other = await SendAsync(client, stranger, HttpMethod.Get, invoiceUrl))
        {
            await AssertNotFoundProblemAsync(other);
        }

        // The Approved Estimate still refuses Edit and Delete (Story 4.4).
        var version = estimate.GetProperty("version").GetInt32();
        using (var edit = await SendAsync(client, provider, HttpMethod.Put, EstimateUrl(estimateId), new { items = new[] { EstimateItem("Valve", 45m, "Material", true, 1) }, version }))
        {
            Assert.Equal([("id", ErrorCodes.EstimateNotDraft)], await AssertValidationFailedAsync(edit));
        }

        using var delete = await SendAsync(client, provider, HttpMethod.Delete, $"{EstimateUrl(estimateId)}?version={version}");
        Assert.Equal([("id", ErrorCodes.EstimateNotDraft)], await AssertValidationFailedAsync(delete));
    }

    [Fact]
    public async Task Invoice_numbers_go_I_0001_then_I_0002_for_each_Provider_on_their_own()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var other = await SignUpWithTaxAsync(client);

        Assert.Equal("I-0001", await ApproveNewEstimateAsync(client, provider));
        Assert.Equal("I-0002", await ApproveNewEstimateAsync(client, provider));
        Assert.Equal("I-0001", await ApproveNewEstimateAsync(client, other));
    }

    [Fact]
    public async Task The_Invoice_is_created_on_the_Providers_day_at_11_30_PM_in_Los_Angeles()
    {
        var now = DateTimeOffset.UtcNow;
        var clock = new MutableTimeProvider(now);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        await SetTimeZoneAsync(client, provider, "America/Los_Angeles");
        var (jobId, _, token) = await LinkedEstimateAsync(client, provider, ValidEstimateBody());

        // The next 07:30 UTC: 11:30 PM (PST) or 12:30 AM (PDT) in Los Angeles, inside the link's 7 days; the public link needs no sign-in.
        var lateEvening = new DateTimeOffset(now.UtcDateTime.Date.AddHours(7.5), TimeSpan.Zero);
        lateEvening = lateEvening > now ? lateEvening : lateEvening.AddDays(1);
        clock.Advance(lateEvening - now);
        using (var approved = await AnswerFromLinkAsync(client, token, ApproveRoute, version: 0))
        {
            Assert.Equal(HttpStatusCode.OK, approved.StatusCode);
        }

        clock.Advance(now - lateEvening);
        var expected = DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(lateEvening, TimeZoneInfo.FindSystemTimeZoneById("America/Los_Angeles")).DateTime);
        Assert.Equal(
            expected.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            (await GetJobAsync(client, provider, jobId)).GetProperty("invoice").GetProperty("createdOn").GetString());
    }

    [Theory]
    [MemberData(nameof(NoInvoiceAnswers))]
    public async Task A_refused_or_rejected_answer_makes_no_Invoice_and_uses_no_number(string answer)
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, estimateId, token) = await LinkedEstimateAsync(client, provider, ValidEstimateBody());
        var version = 0;
        switch (answer)
        {
            case "already answered":
                using (var first = await AnswerFromLinkAsync(client, token, ApproveRoute, version: 0))
                {
                    Assert.Equal(HttpStatusCode.OK, first.StatusCode);
                }

                break;
            case "stale version":
                version = 5;
                break;
            case "canceled":
                using (var cancel = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version = 0 }))
                {
                    Assert.Equal(HttpStatusCode.OK, cancel.StatusCode);
                }

                break;
            case "expired link":
                await MoveLinkTimeBackAsync(factory, estimateId, TimeSpan.FromDays(7));
                break;
        }

        using (var response = await AnswerFromLinkAsync(client, token, answer == "reject" ? RejectRoute : ApproveRoute, version))
        {
            Assert.Equal(answer == "reject", response.StatusCode == HttpStatusCode.OK);
        }

        var invoices = answer == "already answered" ? 1 : 0;
        Assert.Equal(invoices, await CountInvoicesAsync(factory, provider));
        Assert.Equal(invoices == 0, (await GetJobAsync(client, provider, jobId)).GetProperty("invoice").ValueKind == JsonValueKind.Null);
        Assert.Equal(invoices == 0 ? "I-0001" : "I-0002", await ApproveNewEstimateAsync(client, provider));
    }

    [Fact]
    public async Task Two_approvals_at_once_give_one_200_and_one_409_and_one_Invoice()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, _, token) = await LinkedEstimateAsync(client, provider, ValidEstimateBody());

        var responses = await Task.WhenAll(
            AnswerFromLinkAsync(client, token, ApproveRoute, version: 0),
            AnswerFromLinkAsync(client, token, ApproveRoute, version: 0));
        var statuses = responses.Select(response => response.StatusCode).Order().ToList();
        foreach (var response in responses)
        {
            response.Dispose();
        }

        Assert.Equal([HttpStatusCode.OK, HttpStatusCode.Conflict], statuses);
        Assert.Equal(1, await CountInvoicesAsync(factory, provider));
        Assert.Equal("I-0001", (await GetJobAsync(client, provider, jobId)).GetProperty("invoice").GetProperty("number").GetString());
    }

    [Fact]
    public async Task Approved_again_after_Cancel_and_Move_to_Active_keeps_the_one_Invoice_and_Delete_job_removes_it_and_its_number_is_never_reused()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, estimateId, token) = await LinkedEstimateAsync(client, provider, ValidEstimateBody());
        using (var approved = await AnswerFromLinkAsync(client, token, ApproveRoute, version: 0))
        {
            Assert.Equal(HttpStatusCode.OK, approved.StatusCode);
        }

        var invoiceId = (await GetJobAsync(client, provider, jobId)).GetProperty("invoice").GetProperty("id").GetGuid();
        using (var cancel = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version = 0 }))
        {
            Assert.Equal(HttpStatusCode.OK, cancel.StatusCode);
        }

        using (var moved = await SendAsync(client, provider, HttpMethod.Post, MoveToActiveUrl(jobId), new { version = 1 }))
        {
            Assert.Equal(HttpStatusCode.OK, moved.StatusCode);
        }

        await GenerateLinkAsync(client, provider, estimateId);
        using (var again = await AnswerFromLinkAsync(client, token, ApproveRoute, version: 3))
        {
            Assert.Equal(HttpStatusCode.OK, again.StatusCode);
        }

        var job = await GetJobAsync(client, provider, jobId);
        Assert.Equal((invoiceId, "I-0001", "Approved"), (job.GetProperty("invoice").GetProperty("id").GetGuid(), job.GetProperty("invoice").GetProperty("number").GetString(), job.GetProperty("estimate").GetProperty("status").GetString()));
        Assert.Equal(1, await CountInvoicesAsync(factory, provider));

        // Cancel and Move to Active once more: a Draft Estimate and a Pending Invoice, which go with the Job (decision 3).
        using (var cancel = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version = 2 }))
        {
            Assert.Equal(HttpStatusCode.OK, cancel.StatusCode);
        }

        using (var moved = await SendAsync(client, provider, HttpMethod.Post, MoveToActiveUrl(jobId), new { version = 3 }))
        {
            var active = await AssertOkNoStoreAsync(moved);
            Assert.Equal((true, true, "Pending"), (active.GetProperty("canBeDeleted").GetBoolean(), active.GetProperty("hasDraftDocuments").GetBoolean(), active.GetProperty("invoice").GetProperty("status").GetString()));
        }

        using (var deleted = await SendAsync(client, provider, HttpMethod.Delete, JobUrl(jobId)))
        {
            Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        }

        using (var gone = await SendAsync(client, provider, HttpMethod.Get, $"{InvoicesUrl}/{invoiceId}"))
        {
            await AssertNotFoundProblemAsync(gone);
        }

        Assert.Equal(0, await CountInvoicesAsync(factory, provider));
        Assert.Equal("I-0002", await ApproveNewEstimateAsync(client, provider));
    }

    private static object TwoItemsBody() => new
    {
        items = new[] { EstimateItem("Valve", 45m, "Material", true, 2), EstimateItem("Labor", 80.5m, "Service", false, 1) },
    };

    // A new Job of the Provider (for the Customer and at the address given, or of a new Customer with no address) with an
    // Estimate made from the body and its link; returns the ids and the link's token.
    private static async Task<(Guid JobId, Guid EstimateId, string Token)> LinkedEstimateAsync(
        HttpClient client, SignedUpProvider provider, object body, Guid? customerId = null, string? address = null)
    {
        var visit = Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak");
        Guid jobId;
        if (customerId is null)
        {
            jobId = (await CreateJobWithVisitsAsync(client, provider, visit)).GetProperty("id").GetGuid();
        }
        else
        {
            jobId = await CreateJobAsync(client, provider, new { customerId, address, description = "Fix kitchen sink", visits = new[] { visit } });
        }

        Guid estimateId;
        using (var created = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(jobId), body))
        {
            Assert.Equal(HttpStatusCode.Created, created.StatusCode);
            estimateId = (await ReadJsonAsync(created)).GetProperty("id").GetGuid();
        }

        var link = (await GenerateLinkAsync(client, provider, estimateId)).GetProperty("link").GetString()!;
        return (jobId, estimateId, link[(link.LastIndexOf('/') + 1)..]);
    }

    // Approves a new Estimate of the Provider from its link and returns the number of the Invoice it made.
    private static async Task<string?> ApproveNewEstimateAsync(HttpClient client, SignedUpProvider provider)
    {
        var (jobId, _, token) = await LinkedEstimateAsync(client, provider, ValidEstimateBody());
        using (var approved = await AnswerFromLinkAsync(client, token, ApproveRoute, version: 0))
        {
            Assert.Equal(HttpStatusCode.OK, approved.StatusCode);
        }

        var invoice = (await GetJobAsync(client, provider, jobId)).GetProperty("invoice");
        return invoice.ValueKind == JsonValueKind.Null ? null : invoice.GetProperty("number").GetString();
    }

    private static async Task<JsonElement> GetOkAsync(HttpClient client, SignedUpProvider provider, string url)
    {
        using var response = await SendAsync(client, provider, HttpMethod.Get, url);
        return await AssertOkNoStoreAsync(response);
    }

    private static string[] ItemsOf(JsonElement document) =>
        [.. document.GetProperty("items").EnumerateArray().Select(item => string.Join(
            "|", item.GetProperty("name").GetString(), item.GetProperty("unitPrice").GetRawText(), item.GetProperty("type").GetString(), item.GetProperty("taxable").GetBoolean(), item.GetProperty("quantity").GetInt32()))];

    private static async Task SetTimeZoneAsync(HttpClient client, SignedUpProvider provider, string timeZoneId)
    {
        var profileUrl = $"/api/providers/{provider.Id}";
        var version = (await GetOkAsync(client, provider, profileUrl)).GetProperty("version").GetInt32();
        using var saved = await SendAsync(client, provider, HttpMethod.Put, $"{profileUrl}/tax-and-time-zone", new { taxName = "Sales tax", taxRate = 8.25m, timeZoneId, version });
        Assert.Equal(HttpStatusCode.OK, saved.StatusCode);
    }

    // A My Items "Valve" at the Estimate's price, then a new price: the Invoice's copy must not follow it.
    private static async Task ChangeMyItemPriceAsync(HttpClient client, SignedUpProvider provider)
    {
        Guid id;
        using (var created = await SendAsync(client, provider, HttpMethod.Post, "/api/catalog-items", new { name = "Valve", unitPrice = 45m, type = "Material", taxStatus = "Taxable" }))
        {
            Assert.Equal(HttpStatusCode.Created, created.StatusCode);
            id = (await ReadJsonAsync(created)).GetProperty("id").GetGuid();
        }

        using var updated = await SendAsync(client, provider, HttpMethod.Put, $"/api/catalog-items/{id}", new { name = "Valve", unitPrice = 60m, type = "Material", taxStatus = "Taxable", version = 0 });
        Assert.Equal(HttpStatusCode.OK, updated.StatusCode);
    }

    private static async Task<int> CountInvoicesAsync(ApiFactory factory, SignedUpProvider provider)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        return await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database
            .SqlQuery<int>($"SELECT COUNT(*) AS [Value] FROM Invoices WHERE ProviderId = {provider.Id}")
            .SingleAsync();
    }
}