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
/// <c>POST /api/public/invoices/{token}/reject</c> (Story 5.10, Design Note 5.10/5.11-T1), the twin of Pay with a comment and no
/// Job: anonymous; the checks in order (token shape, lookup, Canceled, already answered, a Pending one needs a working link, a stale
/// version, and only then the comment); one save for the Invoice and the event; the Provider's side; the headers and the shared
/// rate limit.
/// </summary>
public sealed partial class PublicInvoicesControllerTests
{
    private const string Comment = "Too much, sorry";

    [Fact]
    public async Task Reject_returns_200_with_the_view_rejectedOn_and_the_comment_with_no_sign_in_and_the_Provider_sees_Rejected_an_Active_Job_and_one_event()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (accessToken, token, invoiceId) = await MakeLinkAsync(client);
        var jobId = await JobIdOfAsync(factory, invoiceId);

        // A bad access token sent along is ignored.
        using var request = new HttpRequestMessage(HttpMethod.Post, RejectUrl(token)) { Content = JsonContent.Create(new { version = 0, comment = $"  {Comment}  " }) };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", "not-a-token");
        using var response = await client.SendAsync(request);

        var view = await ReadAsync(response, HttpStatusCode.OK);
        Assert.Equal(ViewNames, Names(view));
        Assert.Equal(1, view.GetProperty("version").GetInt32());
        Assert.Equal(ProvidersToday(), view.GetProperty("rejectedOn").GetString());
        Assert.Equal((Comment, JsonValueKind.Null), (view.GetProperty("customerComment").GetString(), view.GetProperty("paidOn").ValueKind));

        var invoice = await SendAsync(client, accessToken, HttpMethod.Get, $"/api/invoices/{invoiceId}");
        Assert.Equal(("Rejected", Comment, 1), (invoice.GetProperty("status").GetString(), invoice.GetProperty("customerComment").GetString(), invoice.GetProperty("version").GetInt32()));
        Assert.Equal(view.GetProperty("rejectedOn").GetString(), invoice.GetProperty("rejectedOn").GetString());
        var job = await SendAsync(client, accessToken, HttpMethod.Get, $"/api/jobs/{jobId}");
        Assert.Equal(("Active", "Rejected", 0), (job.GetProperty("status").GetString(), job.GetProperty("invoice").GetProperty("status").GetString(), job.GetProperty("version").GetInt32()));
        Assert.Equal(1, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM InvoiceEvents WHERE InvoiceId = {invoiceId} AND Type = 'InvoiceRejected' AND Comment = {Comment}"));

        // The rejected page keeps showing, and the version poll gives the raised version.
        using var again = await client.GetAsync(Url(token));
        Assert.Equal(Comment, (await ReadAsync(again, HttpStatusCode.OK)).GetProperty("customerComment").GetString());
        using var poll = await client.GetAsync($"{Url(token)}/version");
        Assert.Equal(1, (await ReadAsync(poll, HttpStatusCode.OK)).GetProperty("version").GetInt32());
    }

    [Fact]
    public async Task The_rejection_day_is_the_Providers_day_at_11_30_PM()
    {
        // 03:30 UTC on Dec 6 is 9:30 PM on Dec 5 in Chicago.
        using var factory = await FactoryAsync(new FixedTimeProvider(new DateTimeOffset(2026, 12, 6, 3, 30, 0, TimeSpan.Zero)), useClockForAccessTokens: true);
        using var client = factory.CreateClient();
        var (_, token, _) = await MakeLinkAsync(client);

        using var response = await client.PostAsJsonAsync(RejectUrl(token), new { version = 0, comment = Comment });

        Assert.Equal("2026-12-05", (await ReadAsync(response, HttpStatusCode.OK)).GetProperty("rejectedOn").GetString());
    }

    [Theory]
    [InlineData("", ErrorCodes.InvoiceCommentRequired)]
    [InlineData("   \n ", ErrorCodes.InvoiceCommentRequired)]
    [InlineData(null, ErrorCodes.InvoiceCommentRequired)]
    [InlineData("1001", ErrorCodes.InvoiceCommentTooLong)]
    [InlineData("1000", null)]
    [InlineData("<b>Hi</b>\nthere", null)]
    public async Task The_comment_is_required_up_to_1000_characters_and_stored_as_plain_text(string? comment, string? code)
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (_, token, invoiceId) = await MakeLinkAsync(client);
        var sent = comment is "1000" or "1001" ? new string('a', int.Parse(comment, System.Globalization.CultureInfo.InvariantCulture)) : comment;

        using var response = await client.PostAsJsonAsync(RejectUrl(token), new { version = 0, comment = sent });

        if (code is null)
        {
            Assert.Equal(sent, (await ReadAsync(response, HttpStatusCode.OK)).GetProperty("customerComment").GetString());
            return;
        }

        var body = await ReadAsync(response, HttpStatusCode.BadRequest);
        Assert.Equal(ErrorCodes.ValidationFailed, body.GetProperty("code").GetString());
        var error = Assert.Single(body.GetProperty("errors").EnumerateArray());
        Assert.Equal(("comment", code), (error.GetProperty("field").GetString(), error.GetProperty("code").GetString()));
        Assert.Equal(0, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM InvoiceEvents WHERE InvoiceId = {invoiceId}"));
        Assert.Equal(1, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM Invoices WHERE Id = {invoiceId} AND Status = 'Pending' AND Version = 0"));
    }

    [Fact]
    public async Task A_second_rejection_and_a_rejection_after_Pay_are_409_already_answered_with_the_saved_answer_whatever_the_version_the_link_time_and_the_comment()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (_, token, invoiceId) = await MakeLinkAsync(client);
        using var first = await client.PostAsJsonAsync(RejectUrl(token), new { version = 0, comment = Comment });
        var rejectedOn = (await ReadAsync(first, HttpStatusCode.OK)).GetProperty("rejectedOn").GetString();
        await ExecuteAsync(factory, $"UPDATE Invoices SET LinkExpiresAt = DATEADD(day, -30, SYSDATETIMEOFFSET()) WHERE Id = {invoiceId}");

        foreach (var (version, comment) in new[] { (0, Comment), (1, "Another"), (7, ""), (1, (string?)null) })
        {
            using var second = await client.PostAsJsonAsync(RejectUrl(token), new { version, comment });

            var problem = await ReadAsync(second, HttpStatusCode.Conflict);
            Assert.Equal(ErrorCodes.InvoiceAlreadyAnswered, problem.GetProperty("code").GetString());
            var answer = problem.GetProperty("invoiceAnswer");
            Assert.Equal((JsonValueKind.Null, rejectedOn, Comment), (answer.GetProperty("paidOn").ValueKind, answer.GetProperty("rejectedOn").GetString(), answer.GetProperty("customerComment").GetString()));
        }

        Assert.Equal(1, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM InvoiceEvents WHERE InvoiceId = {invoiceId}"));

        // A Paid Invoice answers with its payment.
        var (_, paidToken, paidId) = await MakeLinkAsync(client);
        using (var paid = await client.PostAsJsonAsync(PayUrl(paidToken), new { version = 0 }))
        {
            Assert.Equal(HttpStatusCode.OK, paid.StatusCode);
        }

        using var late = await client.PostAsJsonAsync(RejectUrl(paidToken), new { version = 1, comment = Comment });
        var lateProblem = await ReadAsync(late, HttpStatusCode.Conflict);
        Assert.Equal(ErrorCodes.InvoiceAlreadyAnswered, lateProblem.GetProperty("code").GetString());
        Assert.Equal(JsonValueKind.String, lateProblem.GetProperty("invoiceAnswer").GetProperty("paidOn").ValueKind);
        Assert.Equal(1, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM InvoiceEvents WHERE InvoiceId = {paidId}"));
    }

    [Fact]
    public async Task A_stale_version_is_409_changed_elsewhere_before_the_comment_is_checked_and_nothing_is_saved()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (_, token, invoiceId) = await MakeLinkAsync(client);
        await ExecuteAsync(factory, $"UPDATE Invoices SET Version = 3 WHERE Id = {invoiceId}");

        using var response = await client.PostAsJsonAsync(RejectUrl(token), new { version = 0, comment = "" });

        Assert.Equal(ErrorCodes.ChangedElsewhere, (await ReadAsync(response, HttpStatusCode.Conflict)).GetProperty("code").GetString());
        Assert.Equal(0, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM InvoiceEvents WHERE InvoiceId = {invoiceId}"));
        Assert.Equal(1, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM Invoices WHERE Id = {invoiceId} AND Status = 'Pending'"));

        using var current = await client.PostAsJsonAsync(RejectUrl(token), new { version = 3, comment = Comment });
        Assert.Equal(4, (await ReadAsync(current, HttpStatusCode.OK)).GetProperty("version").GetInt32());
    }

    [Fact]
    public async Task Unknown_badly_shaped_and_deleted_tokens_and_expired_links_give_the_same_404_body_as_the_read_even_with_a_blank_comment()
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
            using var response = await client.PostAsJsonAsync(RejectUrl(candidate), new { version = 0, comment = "" });
            Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
            AssertHeaders(response);
            Assert.Equal(expected, await response.Content.ReadAsStringAsync());
        }

        foreach (var expiry in new[] { "DATEADD(day, -30, SYSDATETIMEOFFSET())", "NULL" })
        {
#pragma warning disable EF1002 // Fixed text from this test, no input.
            await ExecuteRawAsync(factory, $"UPDATE Invoices SET LinkExpiresAt = {expiry} WHERE Id = '{invoiceId}'");
#pragma warning restore EF1002
            using var response = await client.PostAsJsonAsync(RejectUrl(token), new { version = 0, comment = Comment });
            Assert.Equal(expected, await response.Content.ReadAsStringAsync());
            Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        }

        Assert.Equal(0, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM InvoiceEvents WHERE InvoiceId = {invoiceId}"));
    }

    [Fact]
    public async Task A_Canceled_Invoice_is_410_with_no_data_even_with_a_blank_comment_and_nothing_is_saved()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (accessToken, token, invoiceId) = await MakeLinkAsync(client);
        var jobId = await JobIdOfAsync(factory, invoiceId);
        await SendAsync(client, accessToken, HttpMethod.Post, $"/api/jobs/{jobId}/cancel", new { version = 0 });

        using var response = await client.PostAsJsonAsync(RejectUrl(token), new { version = 1, comment = "" });

        var problem = await ReadAsync(response, HttpStatusCode.Gone);
        Assert.Equal(ErrorCodes.InvoiceCanceled, problem.GetProperty("code").GetString());
        Assert.DoesNotContain("I-0001", problem.ToString(), StringComparison.Ordinal);
        Assert.Equal(0, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM InvoiceEvents WHERE InvoiceId = {invoiceId}"));
    }

    [Fact]
    public async Task Of_two_rejections_at_once_one_is_saved_and_the_other_is_409()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (_, token, invoiceId) = await MakeLinkAsync(client);

        var responses = await Task.WhenAll(Enumerable.Range(0, 2).Select(async index =>
        {
            using var response = await client.PostAsJsonAsync(RejectUrl(token), new { version = 0, comment = $"Comment {index}" });
            return (response.StatusCode, Code: response.StatusCode == HttpStatusCode.Conflict ? (await ReadJsonAsync(response)).GetProperty("code").GetString() : null);
        }));

        Assert.Equal(1, responses.Count(each => each.StatusCode == HttpStatusCode.OK));
        var lost = Assert.Single(responses, each => each.StatusCode != HttpStatusCode.OK);
        Assert.Equal(HttpStatusCode.Conflict, lost.StatusCode);
        Assert.Contains(lost.Code, new[] { ErrorCodes.InvoiceAlreadyAnswered, ErrorCodes.ChangedElsewhere });
        Assert.Equal(1, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM InvoiceEvents WHERE InvoiceId = {invoiceId}"));
    }

    [Fact]
    public async Task A_rejection_and_a_payment_at_once_save_one_answer_and_one_event()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (_, token, invoiceId) = await MakeLinkAsync(client);

        var responses = await Task.WhenAll(
            client.PostAsJsonAsync(RejectUrl(token), new { version = 0, comment = Comment }),
            client.PostAsJsonAsync(PayUrl(token), new { version = 0 }));
        foreach (var response in responses)
        {
            response.Dispose();
        }

        Assert.Equal(1, responses.Count(response => response.StatusCode == HttpStatusCode.OK));
        Assert.Equal(HttpStatusCode.Conflict, Assert.Single(responses, response => response.StatusCode != HttpStatusCode.OK).StatusCode);
        Assert.Equal(1, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM InvoiceEvents WHERE InvoiceId = {invoiceId}"));
    }

    [Fact]
    public async Task Reject_saves_only_the_Invoice_of_the_token_and_not_another_Providers()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (_, token, invoiceId) = await MakeLinkAsync(client);
        var (_, otherToken, otherId) = await MakeLinkAsync(client);

        using var response = await client.PostAsJsonAsync(RejectUrl(token), new { version = 0, comment = Comment });

        await ReadAsync(response, HttpStatusCode.OK);
        Assert.Equal(1, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM Invoices WHERE Id = {otherId} AND Status = 'Pending' AND Version = 0 AND RejectedOn IS NULL AND CustomerComment IS NULL"));
        Assert.Equal(0, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM InvoiceEvents WHERE InvoiceId = {otherId}"));
        Assert.Equal(1, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM InvoiceEvents WHERE InvoiceId = {invoiceId}"));
        using var other = await client.GetAsync(Url(otherToken));
        Assert.Equal(JsonValueKind.Null, (await ReadAsync(other, HttpStatusCode.OK)).GetProperty("rejectedOn").ValueKind);
    }

    [Theory]
    [InlineData("{}")]
    [InlineData("{\"version\":\"0\",\"comment\":\"x\"}")]
    [InlineData("not json")]
    public async Task A_reject_body_without_a_numeric_version_is_400_validation_failed(string body)
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (_, token, invoiceId) = await MakeLinkAsync(client);
        using var content = new StringContent(body, System.Text.Encoding.UTF8, "application/json");

        using var response = await client.PostAsync(RejectUrl(token), content);

        Assert.Equal(ErrorCodes.ValidationFailed, (await ReadAsync(response, HttpStatusCode.BadRequest)).GetProperty("code").GetString());
        Assert.Equal(0, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM InvoiceEvents WHERE InvoiceId = {invoiceId}"));
    }

    [Fact]
    public async Task A_Rejected_Invoice_is_not_paid_by_Pay_and_Pay_says_already_answered_with_the_rejection()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (_, token, invoiceId) = await MakeLinkAsync(client);
        using (var rejected = await client.PostAsJsonAsync(RejectUrl(token), new { version = 0, comment = Comment }))
        {
            Assert.Equal(HttpStatusCode.OK, rejected.StatusCode);
        }

        using var pay = await client.PostAsJsonAsync(PayUrl(token), new { version = 1 });

        var problem = await ReadAsync(pay, HttpStatusCode.Conflict);
        Assert.Equal(Comment, problem.GetProperty("invoiceAnswer").GetProperty("customerComment").GetString());
        Assert.Equal(1, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM Jobs j JOIN Invoices i ON i.JobId = j.Id WHERE i.Id = {invoiceId} AND j.Status = 'Active'"));
    }

    [Fact]
    public async Task The_61st_request_is_429_with_the_headers_and_Reject_counts_with_the_reads_and_Pay()
    {
        using var factory = await FactoryAsync(settings: new Dictionary<string, string?> { ["RateLimiting:PublicEstimate:PermitLimit"] = "3" });
        using var client = factory.CreateClient();
        var token = TokenLike();

        using var invoice = await client.GetAsync(Url(token));
        using var pay = await client.PostAsJsonAsync(PayUrl(token), new { version = 0 });
        using var reject = await client.PostAsJsonAsync(RejectUrl(token), new { version = 0, comment = Comment });
        using var limited = await client.PostAsJsonAsync(RejectUrl(token), new { version = 0, comment = Comment });

        Assert.Equal(HttpStatusCode.NotFound, reject.StatusCode);
        AssertHeaders(reject);
        Assert.Equal(ErrorCodes.RateLimitExceeded, (await ReadAsync(limited, HttpStatusCode.TooManyRequests)).GetProperty("code").GetString());
    }

    [Fact]
    public void Reject_has_a_request_size_limit_of_16_KB_and_a_body_over_it_is_comment_too_long_on_comment()
    {
        // The test server does not enforce the limit (Kestrel does), so the limit is checked as endpoint metadata; the answer to
        // a body over it is covered by ApiExceptionHandlerTests.
        using var factory = ApiFactory.Shared();
        var endpoint = factory.Services.GetRequiredService<EndpointDataSource>().Endpoints
            .OfType<RouteEndpoint>()
            .Single(candidate => candidate.RoutePattern.RawText == "api/public/invoices/{token}/reject");

        Assert.Equal(16 * 1024, endpoint.Metadata.GetMetadata<IRequestSizeLimitMetadata>()?.MaxRequestBodySize);
        var fieldError = endpoint.Metadata.GetMetadata<OverSizeLimitFieldErrorAttribute>();
        Assert.Equal(("comment", ErrorCodes.InvoiceCommentTooLong), fieldError is null ? default : (fieldError.Field, fieldError.Code));
    }

    private static string RejectUrl(string token) => $"{Url(token)}/reject";

}