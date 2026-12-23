using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

using Microsoft.AspNetCore.Http.Metadata;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// <c>POST /api/invoices/{id}/paid-in-cash</c> (Story 5.9, Design Note 5.9-T1, decision 20): the signed-in Provider's Paid step; the
/// checks in order (no token, another Provider's or an unknown Invoice, not Pending, a stale version); one save for the Invoice and
/// the Job with the same day and no event; the race with the Customer's Pay; what is locked after Paid; the day at 11:30 PM.
/// </summary>
public sealed partial class PublicInvoicesControllerTests
{
    [Fact]
    public async Task Paid_in_cash_returns_200_with_the_Invoice_Paid_in_Cash_and_the_Job_Completed_on_the_same_day_with_no_event_and_the_Customer_page_shows_Paid_in_Cash()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (accessToken, token, invoiceId) = await MakeLinkAsync(client);
        var jobId = await JobIdOfAsync(factory, invoiceId);

        using var response = await CashAsync(client, accessToken, invoiceId, 0);

        var invoice = await ReadCashAsync(response, HttpStatusCode.OK);
        var paidOn = invoice.GetProperty("paidOn").GetString()!;
        Assert.Equal(("Paid", "Cash", 1, "I-0001"), (invoice.GetProperty("status").GetString(), invoice.GetProperty("paymentMethod").GetString(), invoice.GetProperty("version").GetInt32(), invoice.GetProperty("number").GetString()));
        Assert.Equal(ProvidersToday(), paidOn);
        Assert.Equal(invoice.ToString(), (await SendAsync(client, accessToken, HttpMethod.Get, $"/api/invoices/{invoiceId}")).ToString());
        var job = await SendAsync(client, accessToken, HttpMethod.Get, $"/api/jobs/{jobId}");
        Assert.Equal(("Completed", "Paid", paidOn), (job.GetProperty("status").GetString(), job.GetProperty("invoice").GetProperty("status").GetString(), job.GetProperty("paidOn").GetString()));
        Assert.Equal(0, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM InvoiceEvents WHERE InvoiceId = {invoiceId}"));
        Assert.Equal(1, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM Invoices WHERE Id = {invoiceId} AND PaidAt IS NOT NULL AND PaymentMethod = 'Cash'"));

        using var page = await client.GetAsync(Url(token));
        var shown = await ReadAsync(page, HttpStatusCode.OK);
        Assert.Equal((paidOn, "Cash"), (shown.GetProperty("paidOn").GetString(), shown.GetProperty("paymentMethod").GetString()));
        using var poll = await client.GetAsync($"{Url(token)}/version");
        Assert.Equal(1, (await ReadAsync(poll, HttpStatusCode.OK)).GetProperty("version").GetInt32());
    }

    [Fact]
    public async Task Paid_in_cash_works_on_a_Pending_Invoice_with_no_link_and_a_Customer_Pay_online_shows_paymentMethod_Online()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (accessToken, _, invoiceId) = await MakeLinkAsync(client);
        var (otherAccessToken, otherToken, otherId) = await MakeLinkAsync(client);
        await ExecuteAsync(factory, $"UPDATE Invoices SET LinkToken = NULL, LinkExpiresAt = NULL WHERE Id = {invoiceId}");

        using var cash = await CashAsync(client, accessToken, invoiceId, 0);
        using var online = await client.PostAsJsonAsync(PayUrl(otherToken), new { version = 0 });

        Assert.Equal("Cash", (await ReadCashAsync(cash, HttpStatusCode.OK)).GetProperty("paymentMethod").GetString());
        await ReadAsync(online, HttpStatusCode.OK);
        Assert.Equal("Online", (await SendAsync(client, otherAccessToken, HttpMethod.Get, $"/api/invoices/{otherId}")).GetProperty("paymentMethod").GetString());
    }

    [Fact]
    public async Task Paid_in_cash_without_a_token_is_401_and_an_unknown_or_another_Providers_Invoice_is_the_same_404_and_nothing_changes()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (accessToken, _, invoiceId) = await MakeLinkAsync(client);
        var (otherAccessToken, _, _) = await MakeLinkAsync(client);

        using var anonymous = await client.PostAsJsonAsync($"/api/invoices/{invoiceId}/paid-in-cash", new { version = 0 });
        using var foreign = await CashAsync(client, otherAccessToken, invoiceId, 0);
        using var unknown = await CashAsync(client, otherAccessToken, Guid.NewGuid(), 0);

        Assert.Equal(HttpStatusCode.Unauthorized, anonymous.StatusCode);
        var foreignProblem = await ReadCashAsync(foreign, HttpStatusCode.NotFound);
        Assert.Equal((HttpStatusCode.NotFound, ErrorCodes.NotFound), (foreign.StatusCode, foreignProblem.GetProperty("code").GetString()));
        Assert.Equal((HttpStatusCode.NotFound, ErrorCodes.NotFound), (unknown.StatusCode, (await ReadJsonAsync(unknown)).GetProperty("code").GetString()));
        Assert.Equal(1, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM Invoices WHERE Id = {invoiceId} AND Status = 'Pending' AND PaymentMethod IS NULL"));
        Assert.Equal("Pending", (await SendAsync(client, accessToken, HttpMethod.Get, $"/api/invoices/{invoiceId}")).GetProperty("status").GetString());
    }

    [Theory]
    [InlineData("Rejected")]
    [InlineData("Paid")]
    [InlineData("Canceled")]
    public async Task Paid_in_cash_on_an_Invoice_that_is_not_Pending_is_400_not_pending_on_id_and_nothing_changes(string status)
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (accessToken, _, invoiceId) = await MakeLinkAsync(client);
        await ExecuteAsync(factory, $"UPDATE Invoices SET Status = {status}, RejectedOn = CASE WHEN {status} = 'Rejected' THEN '2026-12-04' END, CustomerComment = CASE WHEN {status} = 'Rejected' THEN 'Too high' END WHERE Id = {invoiceId}");

        // The version is stale too, to show "not Pending" is checked first.
        using var response = await CashAsync(client, accessToken, invoiceId, 9);

        var problem = await ReadCashAsync(response, HttpStatusCode.BadRequest);
        Assert.Equal(ErrorCodes.ValidationFailed, problem.GetProperty("code").GetString());
        var error = Assert.Single(problem.GetProperty("errors").EnumerateArray());
        Assert.Equal(("id", ErrorCodes.InvoiceNotPending), (error.GetProperty("field").GetString(), error.GetProperty("code").GetString()));
        Assert.Equal(1, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM Invoices WHERE Id = {invoiceId} AND Status = {status} AND Version = 0 AND PaymentMethod IS NULL AND PaidOn IS NULL"));
    }

    [Fact]
    public async Task A_second_Paid_in_cash_is_400_not_pending_and_stores_nothing_more()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (accessToken, _, invoiceId) = await MakeLinkAsync(client);
        using var first = await CashAsync(client, accessToken, invoiceId, 0);
        await ReadCashAsync(first, HttpStatusCode.OK);

        using var second = await CashAsync(client, accessToken, invoiceId, 1);

        Assert.Equal(ErrorCodes.ValidationFailed, (await ReadCashAsync(second, HttpStatusCode.BadRequest)).GetProperty("code").GetString());
        Assert.Equal(1, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM Invoices WHERE Id = {invoiceId} AND Version = 1"));
    }

    [Fact]
    public async Task A_stale_version_is_409_changed_elsewhere_for_Paid_in_cash_and_nothing_is_saved()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (accessToken, _, invoiceId) = await MakeLinkAsync(client);
        var jobId = await JobIdOfAsync(factory, invoiceId);
        await ExecuteAsync(factory, $"UPDATE Invoices SET Version = 3 WHERE Id = {invoiceId}");

        using var response = await CashAsync(client, accessToken, invoiceId, 0);

        Assert.Equal(ErrorCodes.ChangedElsewhere, (await ReadCashAsync(response, HttpStatusCode.Conflict)).GetProperty("code").GetString());
        Assert.Equal(1, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM Invoices WHERE Id = {invoiceId} AND Status = 'Pending' AND PaymentMethod IS NULL"));
        Assert.Equal(1, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM Jobs WHERE Id = {jobId} AND Status = 'Active'"));

        using var current = await CashAsync(client, accessToken, invoiceId, 3);
        Assert.Equal(4, (await ReadCashAsync(current, HttpStatusCode.OK)).GetProperty("version").GetInt32());
    }

    [Theory]
    [InlineData("{}")]
    [InlineData("{\"version\":\"0\"}")]
    [InlineData("not json")]
    public async Task A_Paid_in_cash_body_without_a_numeric_version_is_400_validation_failed(string body)
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (accessToken, _, invoiceId) = await MakeLinkAsync(client);
        using var request = new HttpRequestMessage(HttpMethod.Post, $"/api/invoices/{invoiceId}/paid-in-cash")
        {
            Content = new StringContent(body, System.Text.Encoding.UTF8, "application/json"),
        };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);

        using var response = await client.SendAsync(request);

        Assert.Equal(ErrorCodes.ValidationFailed, (await ReadJsonAsync(response)).GetProperty("code").GetString());
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(1, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM Invoices WHERE Id = {invoiceId} AND Status = 'Pending'"));
    }

    [Fact]
    public async Task After_Paid_in_cash_the_Customers_Pay_is_409_already_answered_with_the_day_and_Cash_and_nothing_more_is_saved()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (accessToken, token, invoiceId) = await MakeLinkAsync(client);
        using var cash = await CashAsync(client, accessToken, invoiceId, 0);
        var paidOn = (await ReadCashAsync(cash, HttpStatusCode.OK)).GetProperty("paidOn").GetString();

        using var pay = await client.PostAsJsonAsync(PayUrl(token), new { version = 0 });

        var problem = await ReadAsync(pay, HttpStatusCode.Conflict);
        Assert.Equal(ErrorCodes.InvoiceAlreadyAnswered, problem.GetProperty("code").GetString());
        var answer = problem.GetProperty("invoiceAnswer");
        Assert.Equal((paidOn, "Cash"), (answer.GetProperty("paidOn").GetString(), answer.GetProperty("paymentMethod").GetString()));
        Assert.Equal(0, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM InvoiceEvents WHERE InvoiceId = {invoiceId}"));
    }

    // BUG-058: the Customer's Send after the Provider's Paid in cash gets Cash in the answer too, so the page says "in cash".
    [Fact]
    public async Task After_Paid_in_cash_the_Customers_Reject_is_409_already_answered_with_the_day_and_Cash_and_nothing_more_is_saved()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (accessToken, token, invoiceId) = await MakeLinkAsync(client);
        using var cash = await CashAsync(client, accessToken, invoiceId, 0);
        var paidOn = (await ReadCashAsync(cash, HttpStatusCode.OK)).GetProperty("paidOn").GetString();

        using var reject = await client.PostAsJsonAsync(RejectUrl(token), new { version = 0, comment = "Too high" });

        var problem = await ReadAsync(reject, HttpStatusCode.Conflict);
        Assert.Equal(ErrorCodes.InvoiceAlreadyAnswered, problem.GetProperty("code").GetString());
        var answer = problem.GetProperty("invoiceAnswer");
        Assert.Equal((paidOn, "Cash"), (answer.GetProperty("paidOn").GetString(), answer.GetProperty("paymentMethod").GetString()));
        Assert.Equal(JsonValueKind.Null, answer.GetProperty("rejectedOn").ValueKind);
        Assert.Equal(1, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM Invoices WHERE Id = {invoiceId} AND Status = 'Paid' AND RejectedOn IS NULL AND CustomerComment IS NULL"));
        Assert.Equal(0, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM InvoiceEvents WHERE InvoiceId = {invoiceId}"));
    }

    [Fact]
    public async Task Of_a_Customers_Pay_and_Paid_in_cash_at_once_one_wins_and_the_other_is_refused_and_one_state_is_stored()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (accessToken, token, invoiceId) = await MakeLinkAsync(client);

        var pay = Task.Run(async () =>
        {
            using var response = await client.PostAsJsonAsync(PayUrl(token), new { version = 0 });
            return (response.StatusCode, Code: response.StatusCode == HttpStatusCode.OK ? null : (await ReadJsonAsync(response)).GetProperty("code").GetString());
        });
        var cash = Task.Run(async () =>
        {
            using var response = await CashAsync(client, accessToken, invoiceId, 0);
            return (response.StatusCode, Code: response.StatusCode == HttpStatusCode.OK ? null : (await ReadJsonAsync(response)).GetProperty("code").GetString());
        });
        var results = await Task.WhenAll(pay, cash);

        Assert.Equal(1, results.Count(each => each.StatusCode == HttpStatusCode.OK));
        var lost = Assert.Single(results, each => each.StatusCode != HttpStatusCode.OK);
        // The loser hears 409 when its save lost the race (Pay: already answered or changed elsewhere; cash: changed elsewhere). A cash
        // request that loaded the Invoice after the Customer's Pay had committed finds it Paid and gets 400 invoice.not_pending, as for
        // any Invoice that is not Pending: both outcomes are right, which one happens depends on the timing.
        if (lost.StatusCode == HttpStatusCode.Conflict)
        {
            Assert.Contains(lost.Code, new[] { ErrorCodes.InvoiceAlreadyAnswered, ErrorCodes.ChangedElsewhere });
        }
        else
        {
            Assert.Equal(HttpStatusCode.BadRequest, lost.StatusCode);
            Assert.Equal(ErrorCodes.ValidationFailed, lost.Code);
            Assert.Equal(results[1], lost);
        }

        // One state: Paid once, with the method and the event of the winner only.
        var payWon = results[0].StatusCode == HttpStatusCode.OK;
        Assert.Equal(1, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM Invoices WHERE Id = {invoiceId} AND Status = 'Paid' AND Version = 1 AND PaymentMethod = {(payWon ? "Online" : "Cash")}"));
        Assert.Equal(payWon ? 1 : 0, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM InvoiceEvents WHERE InvoiceId = {invoiceId}"));
        Assert.Equal(1, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM Jobs j JOIN Invoices i ON i.JobId = j.Id WHERE i.Id = {invoiceId} AND j.Status = 'Completed' AND j.Version = 1"));
    }

    [Fact]
    public async Task After_Paid_in_cash_Generate_link_is_refused_Cancel_job_leaves_the_Invoice_Paid_and_the_Completed_Job_cannot_be_edited_deleted_or_canceled()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (accessToken, _, invoiceId) = await MakeLinkAsync(client);
        var jobId = await JobIdOfAsync(factory, invoiceId);
        using var cash = await CashAsync(client, accessToken, invoiceId, 0);
        await ReadCashAsync(cash, HttpStatusCode.OK);
        var invoiceBefore = await SendAsync(client, accessToken, HttpMethod.Get, $"/api/invoices/{invoiceId}");
        var jobBefore = await SendAsync(client, accessToken, HttpMethod.Get, $"/api/jobs/{jobId}");
        var version = jobBefore.GetProperty("version").GetInt32();

        Assert.Equal(("id", ErrorCodes.InvoiceNotPending), await FirstErrorAsync(client, accessToken, HttpMethod.Post, $"/api/invoices/{invoiceId}/link"));
        Assert.Equal(("id", ErrorCodes.JobCompletedLocked), await FirstErrorAsync(client, accessToken, HttpMethod.Post, $"/api/jobs/{jobId}/cancel", new { version }));
        Assert.Equal(("id", ErrorCodes.JobCompletedLocked), await FirstErrorAsync(client, accessToken, HttpMethod.Delete, $"/api/jobs/{jobId}"));
        Assert.Equal(("id", ErrorCodes.JobCompletedLocked), await FirstErrorAsync(client, accessToken, HttpMethod.Put, $"/api/jobs/{jobId}", new { description = "New title", address = "1 Main St", version }));

        Assert.Equal(invoiceBefore.ToString(), (await SendAsync(client, accessToken, HttpMethod.Get, $"/api/invoices/{invoiceId}")).ToString());
        Assert.Equal(jobBefore.ToString(), (await SendAsync(client, accessToken, HttpMethod.Get, $"/api/jobs/{jobId}")).ToString());
    }

    // 05:30 UTC on Dec 7 is 11:30 PM on Dec 6 in Chicago (CST, UTC-6): the Provider's day is the 6th, not the UTC 7th. The clock is set
    // first and the Provider signs in after, so the access token is issued and checked at that same fake time (UseClockForAccessTokens).
    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task At_11_30_PM_in_the_Providers_time_zone_Pay_and_Paid_in_cash_give_that_day_to_the_Invoice_and_the_Job(bool cash)
    {
        var clock = new MutableTimeProvider(new DateTimeOffset(2026, 12, 7, 5, 30, 0, TimeSpan.Zero));
        using var factory = await FactoryAsync(clock, useClockForAccessTokens: true);
        using var client = factory.CreateClient();
        var (accessToken, token, invoiceId) = await MakeLinkAsync(client);
        var jobId = await JobIdOfAsync(factory, invoiceId);

        using var response = cash
            ? await CashAsync(client, accessToken, invoiceId, 0)
            : await client.PostAsJsonAsync(PayUrl(token), new { version = 0 });

        Assert.Equal("2026-12-06", (cash ? await ReadCashAsync(response, HttpStatusCode.OK) : await ReadAsync(response, HttpStatusCode.OK)).GetProperty("paidOn").GetString());
        Assert.Equal("2026-12-06", (await SendAsync(client, accessToken, HttpMethod.Get, $"/api/invoices/{invoiceId}")).GetProperty("paidOn").GetString());
        Assert.Equal("2026-12-06", (await SendAsync(client, accessToken, HttpMethod.Get, $"/api/jobs/{jobId}")).GetProperty("paidOn").GetString());
        Assert.Equal(1, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM Invoices WHERE Id = {invoiceId} AND PaidOn = '2026-12-06' AND PaidAt = '2026-12-07T05:30:00+00:00'"));
    }

    // The test server does not enforce the limit (Kestrel does), so it is checked as endpoint metadata, as for the Estimate's answers.
    [Theory]
    [InlineData("api/public/invoices/{token}/pay")]
    [InlineData("api/invoices/{id:guid}/paid-in-cash")]
    public void Pay_and_Paid_in_cash_have_a_request_size_limit_of_16_KB(string route)
    {
        using var factory = ApiFactory.Shared();
        var endpoint = factory.Services.GetRequiredService<EndpointDataSource>().Endpoints
            .OfType<RouteEndpoint>()
            .Single(candidate => candidate.RoutePattern.RawText == route);

        Assert.Equal(16 * 1024, endpoint.Metadata.GetMetadata<IRequestSizeLimitMetadata>()!.MaxRequestBodySize);
    }

    // The signed-in route has no public headers; it is no-store as the other Provider routes.
    private static async Task<JsonElement> ReadCashAsync(HttpResponseMessage response, HttpStatusCode expected)
    {
        Assert.Equal(expected, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        return await ReadJsonAsync(response);
    }

    private static string ProvidersToday() =>
        DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(DateTimeOffset.UtcNow, TimeZoneInfo.FindSystemTimeZoneById(TimeZoneId)).DateTime)
            .ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture);

    private static async Task<HttpResponseMessage> CashAsync(HttpClient client, string accessToken, Guid invoiceId, int version)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, $"/api/invoices/{invoiceId}/paid-in-cash") { Content = JsonContent.Create(new { version }) };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        return await client.SendAsync(request);
    }

    // The first field error of a 400 validation.failed.
    private static async Task<(string? Field, string? Code)> FirstErrorAsync(HttpClient client, string accessToken, HttpMethod method, string path, object? body = null)
    {
        using var request = new HttpRequestMessage(method, path) { Content = body is null ? null : JsonContent.Create(body) };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        using var response = await client.SendAsync(request);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var error = (await ReadJsonAsync(response)).GetProperty("errors").EnumerateArray().First();
        return (error.GetProperty("field").GetString(), error.GetProperty("code").GetString());
    }
}