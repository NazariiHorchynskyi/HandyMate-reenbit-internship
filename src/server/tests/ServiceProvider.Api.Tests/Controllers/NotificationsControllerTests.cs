using System.Globalization;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// <c>POST /api/notifications</c> and <c>GET /api/notifications/has-new</c> (Story 6.7, Design Note 6.7-T1), through the running
/// API: a Customer's answer from the link writes one card, the list returns the unread cards and marks exactly those read, the
/// Provider's own actions write none, and one Provider never sees another's. The database tests run on the test SQL Server
/// container (<see cref="SqlServerTestDatabase"/>).
/// </summary>
public sealed partial class NotificationsControllerTests
{
    private const string Password = "Password1";
    private const string TimeZoneId = "America/Chicago";
    private const string NotificationsUrl = "/api/notifications";
    private const string HasNewUrl = "/api/notifications/has-new";

    private static readonly string[] CardNames =
        ["comment", "customerName", "documentId", "documentNumber", "id", "jobTitle", "occurredAt", "total", "type"];

    [Fact]
    public async Task An_approved_Estimate_writes_one_card_with_the_copied_values_and_turns_the_bell_on()
    {
        using var factory = await FactoryAsync();
        using var client = factory.CreateClient();
        var estimate = await MakeEstimateLinkAsync(client);

        using (var approved = await client.PostAsJsonAsync($"/api/public/estimates/{estimate.Token}/approve", new { version = 0 }))
        {
            Assert.Equal(HttpStatusCode.OK, approved.StatusCode);
        }

        Assert.True(await HasNewAsync(client, estimate.AccessToken));
        using var response = await SendAsync(client, estimate.AccessToken, HttpMethod.Post, NotificationsUrl);
        var card = Assert.Single((await ReadOkAsync(response)).GetProperty("notifications").EnumerateArray());
        Assert.Equal(CardNames, PropertyNames(card));
        Assert.Equal("EstimateApproved", card.GetProperty("type").GetString());
        Assert.Equal("E-0001", card.GetProperty("documentNumber").GetString());
        Assert.Equal(estimate.DocumentId, card.GetProperty("documentId").GetGuid());
        Assert.Equal("Test Customer", card.GetProperty("customerName").GetString());
        Assert.Equal("Fix kitchen sink", card.GetProperty("jobTitle").GetString());
        Assert.Equal(90m, card.GetProperty("total").GetDecimal());
        Assert.Equal(JsonValueKind.Null, card.GetProperty("comment").ValueKind);
    }

    [Fact]
    public async Task A_rejected_Estimate_a_paid_and_a_rejected_Invoice_each_write_their_own_card()
    {
        using var factory = await FactoryAsync();
        using var client = factory.CreateClient();

        var rejectedEstimate = await MakeEstimateLinkAsync(client);
        await PostAsync(client, $"/api/public/estimates/{rejectedEstimate.Token}/reject", new { version = 0, comment = "Can you do $150?" });
        var rejection = Assert.Single(await ListAsync(client, rejectedEstimate.AccessToken));
        Assert.Equal("EstimateRejected", rejection.GetProperty("type").GetString());
        Assert.Equal("Can you do $150?", rejection.GetProperty("comment").GetString());

        var paidInvoice = await MakeInvoiceLinkAsync(client);
        await PostAsync(client, $"/api/public/invoices/{paidInvoice.Token}/pay", new { version = 0 });
        var payment = Assert.Single(await ListAsync(client, paidInvoice.AccessToken));
        Assert.Equal("InvoicePaid", payment.GetProperty("type").GetString());
        Assert.Equal("I-0001", payment.GetProperty("documentNumber").GetString());
        Assert.Equal(JsonValueKind.Null, payment.GetProperty("comment").ValueKind);

        var rejectedInvoice = await MakeInvoiceLinkAsync(client);
        await PostAsync(client, $"/api/public/invoices/{rejectedInvoice.Token}/reject", new { version = 0, comment = "Too high" });
        var refusal = Assert.Single(await ListAsync(client, rejectedInvoice.AccessToken));
        Assert.Equal("InvoiceRejected", refusal.GetProperty("type").GetString());
        Assert.Equal("Too high", refusal.GetProperty("comment").GetString());
    }

    [Fact]
    public async Task The_list_returns_the_unread_cards_newest_first_and_the_next_call_is_empty_with_the_bell_off()
    {
        using var factory = await FactoryAsync();
        using var client = factory.CreateClient();
        var estimate = await MakeEstimateLinkAsync(client);
        var invoice = await MakeInvoiceLinkAsync(client, estimate.AccessToken);
        await PostAsync(client, $"/api/public/estimates/{estimate.Token}/approve", new { version = 0 });
        await PostAsync(client, $"/api/public/invoices/{invoice.Token}/reject", new { version = 0, comment = "Too high" });

        var cards = await ListAsync(client, estimate.AccessToken);

        Assert.Equal(["InvoiceRejected", "EstimateApproved"], cards.Select(card => card.GetProperty("type").GetString()));
        Assert.Empty(await ListAsync(client, estimate.AccessToken));
        Assert.False(await HasNewAsync(client, estimate.AccessToken));

        // A new answer shows again and turns the bell back on.
        var second = await MakeInvoiceLinkAsync(client, estimate.AccessToken);
        await PostAsync(client, $"/api/public/invoices/{second.Token}/pay", new { version = 0 });
        Assert.True(await HasNewAsync(client, estimate.AccessToken));
        Assert.Equal(["InvoicePaid"], (await ListAsync(client, estimate.AccessToken)).Select(card => card.GetProperty("type").GetString()));
    }

    [Fact]
    public async Task The_Providers_own_Paid_in_cash_and_Cancel_write_no_card()
    {
        using var factory = await FactoryAsync();
        using var client = factory.CreateClient();
        var invoice = await MakeInvoiceLinkAsync(client);

        using (var cash = await SendAsync(client, invoice.AccessToken, HttpMethod.Post, $"/api/invoices/{invoice.DocumentId}/paid-in-cash", new { version = 0 }))
        {
            Assert.Equal(HttpStatusCode.OK, cash.StatusCode);
        }

        var estimate = await MakeEstimateLinkAsync(client, invoice.AccessToken);
        using (var canceled = await SendAsync(client, invoice.AccessToken, HttpMethod.Post, $"/api/jobs/{estimate.JobId}/cancel", new { version = 0 }))
        {
            Assert.Equal(HttpStatusCode.OK, canceled.StatusCode);
        }

        Assert.False(await HasNewAsync(client, invoice.AccessToken));
        Assert.Empty(await ListAsync(client, invoice.AccessToken));
    }

    [Fact]
    public async Task A_second_Provider_sees_and_reads_only_its_own_cards()
    {
        using var factory = await FactoryAsync();
        using var client = factory.CreateClient();
        var providerA = await MakeEstimateLinkAsync(client);
        var providerB = await MakeEstimateLinkAsync(client);
        await PostAsync(client, $"/api/public/estimates/{providerA.Token}/approve", new { version = 0 });

        // B's own list is empty and reading it marks nothing of A's read.
        Assert.False(await HasNewAsync(client, providerB.AccessToken));
        Assert.Empty(await ListAsync(client, providerB.AccessToken));

        Assert.True(await HasNewAsync(client, providerA.AccessToken));
        Assert.Equal(["EstimateApproved"], (await ListAsync(client, providerA.AccessToken)).Select(card => card.GetProperty("type").GetString()));
    }

    [Fact]
    public async Task Both_notification_endpoints_without_a_token_are_401()
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();

        using var list = await client.PostAsync(new Uri(NotificationsUrl, UriKind.Relative), content: null);
        using var hasNew = await client.GetAsync(new Uri(HasNewUrl, UriKind.Relative));

        foreach (var response in new[] { list, hasNew })
        {
            Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
            using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
            Assert.Equal(ErrorCodes.Unauthorized, problem.RootElement.GetProperty("code").GetString());
        }
    }

    private static async Task<bool> HasNewAsync(HttpClient client, string accessToken)
    {
        using var response = await SendAsync(client, accessToken, HttpMethod.Get, HasNewUrl);
        return (await ReadOkAsync(response)).GetProperty("hasNew").GetBoolean();
    }

    private static async Task<List<JsonElement>> ListAsync(HttpClient client, string accessToken)
    {
        using var response = await SendAsync(client, accessToken, HttpMethod.Post, NotificationsUrl);
        return [.. (await ReadOkAsync(response)).GetProperty("notifications").EnumerateArray()];
    }

    private static async Task PostAsync(HttpClient client, string path, object body)
    {
        using var response = await client.PostAsJsonAsync(path, body);
        Assert.True(response.IsSuccessStatusCode, $"POST {path} gave {(int)response.StatusCode}.");
    }

    private static string[] PropertyNames(JsonElement element) =>
        [.. element.EnumerateObject().Select(property => property.Name).Order(StringComparer.Ordinal)];

    /// <summary>Checks a 200 answer with <c>no-store</c> and returns its body.</summary>
    private static async Task<JsonElement> ReadOkAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return json.RootElement.Clone();
    }

    private static async Task<HttpResponseMessage> SendAsync(
        HttpClient client, string accessToken, HttpMethod method, string path, object? body = null)
    {
        using var request = new HttpRequestMessage(method, path) { Content = body is null ? null : JsonContent.Create(body) };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        return await client.SendAsync(request);
    }

    private static async Task<JsonElement> CallAsync(HttpClient client, string accessToken, HttpMethod method, string path, object? body = null)
    {
        using var response = await SendAsync(client, accessToken, method, path, body);
        Assert.True(response.IsSuccessStatusCode, $"{method} {path} gave {(int)response.StatusCode}.");
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return json.RootElement.Clone();
    }

    private static async Task<ApiFactory> FactoryAsync() => new(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync());

    /// <summary>Signs a Provider up (or reuses <paramref name="accessToken"/>), makes a Customer, a Job and its Estimate, and generates the link.</summary>
    private static async Task<Linked> MakeEstimateLinkAsync(HttpClient client, string? accessToken = null)
    {
        var token = accessToken ?? await SignUpAsync(client);
        var jobId = await MakeJobAsync(client, token);
        var estimate = await CallAsync(client, token, HttpMethod.Post, $"/api/jobs/{jobId}/estimates", Items());
        var estimateId = estimate.GetProperty("id").GetGuid();
        var link = await CallAsync(client, token, HttpMethod.Post, $"/api/estimates/{estimateId}/link");
        return new Linked(token, link.GetProperty("link").GetString()!.Split("/e/")[1], estimateId, jobId);
    }

    /// <summary>The same for an Invoice made directly in its own Job.</summary>
    private static async Task<Linked> MakeInvoiceLinkAsync(HttpClient client, string? accessToken = null)
    {
        var token = accessToken ?? await SignUpAsync(client);
        var jobId = await MakeJobAsync(client, token);
        var invoice = await CallAsync(client, token, HttpMethod.Post, $"/api/jobs/{jobId}/invoices", Items());
        var invoiceId = invoice.GetProperty("id").GetGuid();
        var link = await CallAsync(client, token, HttpMethod.Post, $"/api/invoices/{invoiceId}/link");
        return new Linked(token, link.GetProperty("link").GetString()!.Split("/i/")[1], invoiceId, jobId);
    }

    private static object Items() =>
        new { items = new[] { new { name = "Valve", unitPrice = 45m, type = "Material", taxable = false, quantity = 2 } } };

    private static async Task<Guid> MakeJobAsync(HttpClient client, string accessToken)
    {
        var customer = await CallAsync(client, accessToken, HttpMethod.Post, "/api/customers", new { name = "Test Customer", email = "c@example.com" });
        var soon = DateTime.UtcNow.AddDays(2).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        var job = await CallAsync(client, accessToken, HttpMethod.Post, "/api/jobs", new
        {
            customerId = customer.GetProperty("id").GetGuid(),
            description = "Fix kitchen sink",
            visits = new[] { new { date = soon, startTime = "09:00:00", endTime = "10:00:00", purpose = "Inspect the leak" } },
        });
        return job.GetProperty("id").GetGuid();
    }

    private static async Task<string> SignUpAsync(HttpClient client)
    {
        using var response = await client.PostAsJsonAsync(
            "/api/auth/sign-up",
            new { email = $"notifications.{Guid.NewGuid():N}@example.com", password = Password, timeZoneId = TimeZoneId });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return json.RootElement.GetProperty("accessToken").GetString()!;
    }

    private sealed record Linked(string AccessToken, string Token, Guid DocumentId, Guid JobId);
}