using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Infrastructure.Persistence;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// <c>POST /api/public/invoices/{token}/pay</c> (Story 5.9, Design Note 5.9-T1): anonymous; the checks in order (token shape,
/// lookup, Canceled, already answered, a Pending one needs a working link, a stale version); one save for the Invoice, the Job and
/// the event; the Provider's side; the three headers and the shared rate limit.
/// </summary>
public sealed partial class PublicInvoicesControllerTests
{
    [Fact]
    public async Task Pay_returns_200_with_the_view_and_paidOn_with_no_sign_in_and_the_Provider_sees_Paid_a_Completed_Job_and_one_event()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (accessToken, token, invoiceId) = await MakeLinkAsync(client);
        var jobId = await JobIdOfAsync(factory, invoiceId);

        // A bad access token sent along is ignored.
        using var request = new HttpRequestMessage(HttpMethod.Post, PayUrl(token)) { Content = JsonContent.Create(new { version = 0 }) };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", "not-a-token");
        using var response = await client.SendAsync(request);

        var view = await ReadAsync(response, HttpStatusCode.OK);
        Assert.Equal(ViewNames, Names(view));
        Assert.Equal(1, view.GetProperty("version").GetInt32());
        var paidOn = view.GetProperty("paidOn").GetString()!;
        Assert.Equal("Online", view.GetProperty("paymentMethod").GetString());
        Assert.Equal(DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(DateTimeOffset.UtcNow, TimeZoneInfo.FindSystemTimeZoneById(TimeZoneId)).DateTime).ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture), paidOn);

        var invoice = await SendAsync(client, accessToken, HttpMethod.Get, $"/api/invoices/{invoiceId}");
        Assert.Equal(("Paid", paidOn, 1), (invoice.GetProperty("status").GetString(), invoice.GetProperty("paidOn").GetString(), invoice.GetProperty("version").GetInt32()));
        var job = await SendAsync(client, accessToken, HttpMethod.Get, $"/api/jobs/{jobId}");
        Assert.Equal(("Completed", "Paid"), (job.GetProperty("status").GetString(), job.GetProperty("invoice").GetProperty("status").GetString()));
        Assert.Equal(paidOn, job.GetProperty("paidOn").GetString());
        Assert.Equal(1, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM InvoiceEvents WHERE InvoiceId = {invoiceId} AND Type = 'InvoicePaid'"));
        Assert.Equal(1, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM Invoices WHERE Id = {invoiceId} AND PaidAt IS NOT NULL"));

        // The paid page keeps showing, and the version poll gives the raised version.
        using var again = await client.GetAsync(Url(token));
        var shown = await ReadAsync(again, HttpStatusCode.OK);
        Assert.Equal((paidOn, "Online"), (shown.GetProperty("paidOn").GetString(), shown.GetProperty("paymentMethod").GetString()));
        using var poll = await client.GetAsync($"{Url(token)}/version");
        Assert.Equal(1, (await ReadAsync(poll, HttpStatusCode.OK)).GetProperty("version").GetInt32());
    }

    [Fact]
    public async Task A_second_payment_is_409_already_answered_with_the_saved_answer_whatever_the_version_and_the_link_time()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (_, token, invoiceId) = await MakeLinkAsync(client);
        using var first = await client.PostAsJsonAsync(PayUrl(token), new { version = 0 });
        var paidOn = (await ReadAsync(first, HttpStatusCode.OK)).GetProperty("paidOn").GetString();
        await ExecuteAsync(factory, $"UPDATE Invoices SET LinkExpiresAt = DATEADD(day, -30, SYSDATETIMEOFFSET()) WHERE Id = {invoiceId}");

        foreach (var version in new[] { 0, 1, 7 })
        {
            using var second = await client.PostAsJsonAsync(PayUrl(token), new { version });

            var problem = await ReadAsync(second, HttpStatusCode.Conflict);
            Assert.Equal(ErrorCodes.InvoiceAlreadyAnswered, problem.GetProperty("code").GetString());
            Assert.False(problem.TryGetProperty("answer", out _));
            var answer = problem.GetProperty("invoiceAnswer");
            Assert.Equal(["customerComment", "paidOn", "paymentMethod", "rejectedOn"], Names(answer));
            Assert.Equal((paidOn, "Online", JsonValueKind.Null, JsonValueKind.Null), (answer.GetProperty("paidOn").GetString(), answer.GetProperty("paymentMethod").GetString(), answer.GetProperty("rejectedOn").ValueKind, answer.GetProperty("customerComment").ValueKind));
        }

        Assert.Equal(1, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM InvoiceEvents WHERE InvoiceId = {invoiceId}"));
    }

    [Fact]
    public async Task A_Rejected_Invoice_is_409_already_answered_with_the_rejection_and_nothing_is_saved()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (_, token, invoiceId) = await MakeLinkAsync(client);
        await ExecuteAsync(factory, $"UPDATE Invoices SET Status = 'Rejected', RejectedOn = '2026-12-04', CustomerComment = 'Too high', LinkExpiresAt = NULL WHERE Id = {invoiceId}");

        using var response = await client.PostAsJsonAsync(PayUrl(token), new { version = 0 });

        var problem = await ReadAsync(response, HttpStatusCode.Conflict);
        Assert.Equal(ErrorCodes.InvoiceAlreadyAnswered, problem.GetProperty("code").GetString());
        Assert.False(problem.TryGetProperty("answer", out _));
        var answer = problem.GetProperty("invoiceAnswer");
        Assert.Equal((JsonValueKind.Null, JsonValueKind.Null, "2026-12-04", "Too high"), (answer.GetProperty("paidOn").ValueKind, answer.GetProperty("paymentMethod").ValueKind, answer.GetProperty("rejectedOn").GetString(), answer.GetProperty("customerComment").GetString()));
        Assert.Equal(0, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM InvoiceEvents WHERE InvoiceId = {invoiceId}"));
        Assert.Equal(1, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM Invoices WHERE Id = {invoiceId} AND Status = 'Rejected'"));
    }

    [Fact]
    public async Task A_stale_version_is_409_changed_elsewhere_and_nothing_is_saved()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (_, token, invoiceId) = await MakeLinkAsync(client);
        await ExecuteAsync(factory, $"UPDATE Invoices SET Version = 3 WHERE Id = {invoiceId}");

        using var response = await client.PostAsJsonAsync(PayUrl(token), new { version = 0 });

        Assert.Equal(ErrorCodes.ChangedElsewhere, (await ReadAsync(response, HttpStatusCode.Conflict)).GetProperty("code").GetString());
        Assert.Equal(0, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM InvoiceEvents WHERE InvoiceId = {invoiceId}"));
        Assert.Equal(1, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM Invoices WHERE Id = {invoiceId} AND Status = 'Pending'"));

        using var current = await client.PostAsJsonAsync(PayUrl(token), new { version = 3 });
        Assert.Equal(4, (await ReadAsync(current, HttpStatusCode.OK)).GetProperty("version").GetInt32());
    }

    [Fact]
    public async Task Unknown_badly_shaped_and_deleted_tokens_and_expired_links_give_the_same_404_body_as_the_read()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (_, token, invoiceId) = await MakeLinkAsync(client);
        var (_, deletedToken, deletedId) = await MakeLinkAsync(client);
        await ExecuteAsync(factory, $"DELETE FROM InvoiceLineItems WHERE InvoiceId = {deletedId}");
        await ExecuteAsync(factory, $"DELETE FROM Invoices WHERE Id = {deletedId}");
        using var read = await client.GetAsync(Url(TokenLike()));
        var expected = await read.Content.ReadAsStringAsync();

        foreach (var candidate in new[] { TokenLike(), "short", new string('a', 23), deletedToken })
        {
            using var response = await client.PostAsJsonAsync(PayUrl(candidate), new { version = 0 });
            Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
            AssertHeaders(response);
            Assert.Equal(expected, await response.Content.ReadAsStringAsync());
        }

        foreach (var expiry in new[] { "DATEADD(day, -30, SYSDATETIMEOFFSET())", "NULL" })
        {
#pragma warning disable EF1002 // Fixed text from this test, no input.
            await ExecuteRawAsync(factory, $"UPDATE Invoices SET LinkExpiresAt = {expiry} WHERE Id = '{invoiceId}'");
#pragma warning restore EF1002
            using var response = await client.PostAsJsonAsync(PayUrl(token), new { version = 0 });
            Assert.Equal(expected, await response.Content.ReadAsStringAsync());
            Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        }

        Assert.Equal(0, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM InvoiceEvents WHERE InvoiceId = {invoiceId}"));
    }

    [Fact]
    public async Task A_Canceled_Invoice_is_410_with_no_data_and_nothing_is_saved()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (accessToken, token, invoiceId) = await MakeLinkAsync(client);
        var jobId = await JobIdOfAsync(factory, invoiceId);
        await SendAsync(client, accessToken, HttpMethod.Post, $"/api/jobs/{jobId}/cancel", new { version = 0 });

        using var response = await client.PostAsJsonAsync(PayUrl(token), new { version = 1 });

        var problem = await ReadAsync(response, HttpStatusCode.Gone);
        Assert.Equal(ErrorCodes.InvoiceCanceled, problem.GetProperty("code").GetString());
        Assert.DoesNotContain("I-0001", problem.ToString(), StringComparison.Ordinal);
        Assert.Equal(0, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM InvoiceEvents WHERE InvoiceId = {invoiceId}"));
    }

    [Fact]
    public async Task Of_two_payments_at_once_one_is_saved_and_the_other_is_409()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (_, token, invoiceId) = await MakeLinkAsync(client);

        var responses = await Task.WhenAll(Enumerable.Range(0, 2).Select(async _ =>
        {
            using var response = await client.PostAsJsonAsync(PayUrl(token), new { version = 0 });
            return (response.StatusCode, Code: response.StatusCode == HttpStatusCode.OK ? null : (await ReadJsonAsync(response)).GetProperty("code").GetString());
        }));

        Assert.Equal(1, responses.Count(each => each.StatusCode == HttpStatusCode.OK));
        var lost = Assert.Single(responses, each => each.StatusCode != HttpStatusCode.OK);
        Assert.Equal(HttpStatusCode.Conflict, lost.StatusCode);
        Assert.Contains(lost.Code, new[] { ErrorCodes.InvoiceAlreadyAnswered, ErrorCodes.ChangedElsewhere });
        Assert.Equal(1, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM InvoiceEvents WHERE InvoiceId = {invoiceId}"));
    }

    [Fact]
    public async Task Pay_saves_only_the_Invoice_and_Job_of_the_token_and_not_another_Providers()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (_, token, invoiceId) = await MakeLinkAsync(client);
        var (_, otherToken, otherId) = await MakeLinkAsync(client);

        using var response = await client.PostAsJsonAsync(PayUrl(token), new { version = 0 });

        await ReadAsync(response, HttpStatusCode.OK);
        Assert.Equal(1, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM Invoices WHERE Id = {otherId} AND Status = 'Pending' AND Version = 0 AND PaidAt IS NULL"));
        Assert.Equal(0, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM InvoiceEvents WHERE InvoiceId = {otherId}"));
        Assert.Equal(1, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM Jobs j JOIN Invoices i ON i.JobId = j.Id WHERE i.Id = {otherId} AND j.Status = 'Active'"));
        Assert.Equal(1, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM InvoiceEvents WHERE InvoiceId = {invoiceId}"));
        using var other = await client.GetAsync(Url(otherToken));
        Assert.Equal(JsonValueKind.Null, (await ReadAsync(other, HttpStatusCode.OK)).GetProperty("paidOn").ValueKind);
    }

    [Theory]
    [InlineData("{}")]
    [InlineData("{\"version\":\"0\"}")]
    [InlineData("not json")]
    public async Task A_body_without_a_numeric_version_is_400_validation_failed_with_the_three_headers(string body)
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (_, token, invoiceId) = await MakeLinkAsync(client);
        using var content = new StringContent(body, System.Text.Encoding.UTF8, "application/json");

        using var response = await client.PostAsync(PayUrl(token), content);

        Assert.Equal(ErrorCodes.ValidationFailed, (await ReadAsync(response, HttpStatusCode.BadRequest)).GetProperty("code").GetString());
        Assert.Equal(0, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM InvoiceEvents WHERE InvoiceId = {invoiceId}"));
    }

    [Fact]
    public async Task The_61st_request_is_429_with_the_headers_and_Pay_counts_with_the_reads_and_the_Estimate_routes()
    {
        using var factory = await FactoryAsync(settings: new Dictionary<string, string?> { ["RateLimiting:PublicEstimate:PermitLimit"] = "3" });
        using var client = factory.CreateClient();
        var token = TokenLike();

        using var estimate = await client.GetAsync($"/api/public/estimates/{token}");
        using var invoice = await client.GetAsync(Url(token));
        using var pay = await client.PostAsJsonAsync(PayUrl(token), new { version = 0 });
        using var limited = await client.PostAsJsonAsync(PayUrl(token), new { version = 0 });

        Assert.Equal(HttpStatusCode.NotFound, pay.StatusCode);
        AssertHeaders(pay);
        Assert.Equal(ErrorCodes.RateLimitExceeded, (await ReadAsync(limited, HttpStatusCode.TooManyRequests)).GetProperty("code").GetString());
    }

    private static string PayUrl(string token) => $"{Url(token)}/pay";

    private static async Task<int> CountAsync(ApiFactory factory, FormattableString sql)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        return await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.SqlQuery<int>(sql).SingleAsync();
    }
}