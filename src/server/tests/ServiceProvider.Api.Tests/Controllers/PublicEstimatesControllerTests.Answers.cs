using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

using Microsoft.AspNetCore.Http.Metadata;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Application.Estimates;
using ServiceProvider.Infrastructure.Persistence;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// <c>POST /api/public/estimates/{token}/approve</c> and <c>/reject</c> (Stories 4.8 and 4.9, Design Note 4.8-T1): no sign-in, the
/// answer and one event, the comment rule, one answer only, the 4.7-T1 404 and 410, the stale version, and the reads after it.
/// </summary>
public sealed partial class PublicEstimatesControllerTests
{
    private const string LosAngeles = "America/Los_Angeles";
    private const string Approve = "approve";
    private const string Reject = "reject";
    private static readonly string[] AnswerNames = ["approvedOn", "customerComment", "notApprovedOn"];

    // 07:30 UTC on Dec 6 is 11:30 PM on Dec 5 in Los Angeles.
    private static readonly DateTimeOffset LateEveningInLosAngeles = new(2026, 12, 6, 7, 30, 0, TimeSpan.Zero);

    public static TheoryData<string> Routes => new() { Approve, Reject };

    [Fact]
    public async Task Approve_with_no_sign_in_returns_200_with_the_view_on_the_Providers_day_and_records_one_EstimateApproved_event()
    {
        var clock = new MutableTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await FactoryAsync(clock);
        using var client = factory.CreateClient();
        var linked = await LinkAsync(client, LosAngeles);
        MoveTo(clock, LateEveningInLosAngeles);

        using var response = await AnswerAsync(client, linked.Token, Approve, version: 0);

        var view = await ReadAsync(response, HttpStatusCode.OK);
        Assert.Equal(ViewNames, Names(view));
        Assert.Equal(("2026-12-05", 1), (view.GetProperty("approvedOn").GetString(), view.GetProperty("version").GetInt32()));
        Assert.Equal((JsonValueKind.Null, JsonValueKind.Null), (view.GetProperty("notApprovedOn").ValueKind, view.GetProperty("customerComment").ValueKind));
        Assert.Equal(["EstimateApproved|2026-12-05|"], await EventsAsync(factory, linked.EstimateId));
    }

    [Fact]
    public async Task Reject_stores_the_comment_trimmed_with_one_event_and_every_read_shows_the_answer()
    {
        var clock = new MutableTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await FactoryAsync(clock);
        using var client = factory.CreateClient();
        var linked = await LinkAsync(client, LosAngeles);
        MoveTo(clock, LateEveningInLosAngeles);

        using var response = await AnswerAsync(client, linked.Token, Reject, version: 0, comment: "  Can you do $150?\n ");

        var view = await ReadAsync(response, HttpStatusCode.OK);
        Assert.Equal(("2026-12-05", "Can you do $150?"), (view.GetProperty("notApprovedOn").GetString(), view.GetProperty("customerComment").GetString()));
        Assert.Equal(JsonValueKind.Null, view.GetProperty("approvedOn").ValueKind);
        Assert.Equal(["EstimateNotApproved|2026-12-05|Can you do $150?"], await EventsAsync(factory, linked.EstimateId));

        using var publicRead = await client.GetAsync(Url(linked.Token));
        Assert.Equal("Can you do $150?", (await ReadAsync(publicRead, HttpStatusCode.OK)).GetProperty("customerComment").GetString());
        var estimate = await SendAsync(client, linked.AccessToken, HttpMethod.Get, $"/api/estimates/{linked.EstimateId}");
        Assert.Equal(("NotApproved", "2026-12-05", "Can you do $150?"), (
            estimate.GetProperty("status").GetString(),
            estimate.GetProperty("notApprovedOn").GetString(),
            estimate.GetProperty("customerComment").GetString()));
        Assert.Equal(JsonValueKind.Null, estimate.GetProperty("approvedOn").ValueKind);
        var job = await SendAsync(client, linked.AccessToken, HttpMethod.Get, $"/api/jobs/{linked.JobId}");
        Assert.Equal(("NotApproved", 1), (job.GetProperty("estimate").GetProperty("status").GetString(), job.GetProperty("estimate").GetProperty("version").GetInt32()));
    }

    [Theory]
    [InlineData("", 400, EstimateErrorCodes.CommentRequired)]
    [InlineData("   \n ", 400, EstimateErrorCodes.CommentRequired)]
    [InlineData(null, 400, EstimateErrorCodes.CommentRequired)]
    [InlineData("1001", 400, EstimateErrorCodes.CommentTooLong)]
    [InlineData("1000", 200, null)]
    [InlineData("<b>Hi</b>\nthere", 200, null)]
    public async Task The_comment_of_a_rejection_is_required_up_to_1000_characters_and_stored_as_plain_text(string? comment, int status, string? code)
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var linked = await LinkAsync(client);
        var sent = comment is "1000" or "1001" ? new string('a', int.Parse(comment, System.Globalization.CultureInfo.InvariantCulture)) : comment;

        using var response = await AnswerAsync(client, linked.Token, Reject, version: 0, comment: sent);

        var body = await ReadAsync(response, (HttpStatusCode)status);
        if (code is null)
        {
            Assert.Equal(sent, body.GetProperty("customerComment").GetString());
            return;
        }

        Assert.Equal(ErrorCodes.ValidationFailed, body.GetProperty("code").GetString());
        var error = Assert.Single(body.GetProperty("errors").EnumerateArray());
        Assert.Equal(("comment", code), (error.GetProperty("field").GetString(), error.GetProperty("code").GetString()));
        Assert.Empty(await EventsAsync(factory, linked.EstimateId));
    }

    [Fact]
    public async Task A_second_answer_is_409_already_answered_with_the_saved_answer_and_nothing_changes()
    {
        var clock = new MutableTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await FactoryAsync(clock);
        using var client = factory.CreateClient();
        var linked = await LinkAsync(client, LosAngeles);
        MoveTo(clock, LateEveningInLosAngeles);
        using (var first = await AnswerAsync(client, linked.Token, Approve, version: 0))
        {
            Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        }

        foreach (var (route, version) in new[] { (Approve, 0), (Approve, 1), (Reject, 1) })
        {
            using var again = await AnswerAsync(client, linked.Token, route, version, comment: "Too much");

            var problem = await ReadAsync(again, HttpStatusCode.Conflict);
            Assert.Equal(EstimateErrorCodes.AlreadyAnswered, problem.GetProperty("code").GetString());
            var answer = problem.GetProperty("answer");
            Assert.Equal(AnswerNames, Names(answer));
            Assert.Equal("2026-12-05", answer.GetProperty("approvedOn").GetString());
            Assert.Equal(JsonValueKind.Null, answer.GetProperty("customerComment").ValueKind);
        }

        using var read = await client.GetAsync(Url(linked.Token));
        var view = await ReadAsync(read, HttpStatusCode.OK);
        Assert.Equal((1, JsonValueKind.Null), (view.GetProperty("version").GetInt32(), view.GetProperty("customerComment").ValueKind));
        Assert.Single(await EventsAsync(factory, linked.EstimateId));
    }

    [Fact]
    public async Task Two_answers_at_once_give_one_200_and_one_409_already_answered_and_one_event()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var linked = await LinkAsync(client);

        var responses = await Task.WhenAll(
            AnswerAsync(client, linked.Token, Approve, version: 0),
            AnswerAsync(client, linked.Token, Reject, version: 0, comment: "Too much"));

        try
        {
            Assert.Equal([HttpStatusCode.OK, HttpStatusCode.Conflict], responses.Select(response => response.StatusCode).Order());
            var loser = responses.Single(response => response.StatusCode == HttpStatusCode.Conflict);
            Assert.Equal(EstimateErrorCodes.AlreadyAnswered, (await ReadAsync(loser, HttpStatusCode.Conflict)).GetProperty("code").GetString());
            Assert.Single(await EventsAsync(factory, linked.EstimateId));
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
    [MemberData(nameof(Routes))]
    public async Task An_answer_with_the_version_from_before_the_Providers_edit_is_409_changed_elsewhere(string route)
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var linked = await LinkAsync(client);
        await SendAsync(client, linked.AccessToken, HttpMethod.Put, $"/api/estimates/{linked.EstimateId}", new
        {
            items = new[] { new { name = "Valve", unitPrice = 50m, type = "Material", taxable = false, quantity = 2 } },
            version = 0,
        });

        using var response = await AnswerAsync(client, linked.Token, route, version: 0, comment: "Too much");

        Assert.Equal(ErrorCodes.ChangedElsewhere, (await ReadAsync(response, HttpStatusCode.Conflict)).GetProperty("code").GetString());
        Assert.Empty(await EventsAsync(factory, linked.EstimateId));
    }

    [Theory]
    [MemberData(nameof(Routes))]
    public async Task An_unknown_deleted_or_expired_link_is_the_same_404_as_the_read_and_a_Canceled_one_is_410(string route)
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await FactoryAsync(clock);
        using var client = factory.CreateClient();
        using var unknownRead = await client.GetAsync(Url(EstimateTokenLike()));
        var readBody = await unknownRead.Content.ReadAsStringAsync();
        var expired = await LinkAsync(client);
        await ExecuteAsync(factory, $"UPDATE Estimates SET LinkExpiresAt = {clock.GetUtcNow()} WHERE Id = {expired.EstimateId}");
        var deleted = await LinkAsync(client);
        using (var delete = new HttpRequestMessage(HttpMethod.Delete, $"/api/estimates/{deleted.EstimateId}?version=0"))
        {
            delete.Headers.Authorization = new AuthenticationHeaderValue("Bearer", deleted.AccessToken);
            using var deleteResponse = await client.SendAsync(delete);
            Assert.Equal(HttpStatusCode.NoContent, deleteResponse.StatusCode);
        }

        foreach (var token in new[] { EstimateTokenLike(), "short", expired.Token, deleted.Token })
        {
            using var response = await AnswerAsync(client, token, route, version: 0, comment: "Too much");
            Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
            AssertHeaders(response);
            Assert.Equal(readBody, await response.Content.ReadAsStringAsync());
        }

        var canceled = await LinkAsync(client);
        await ExecuteAsync(factory, $"UPDATE Estimates SET Status = 'Canceled', LinkExpiresAt = NULL WHERE Id = {canceled.EstimateId}");
        using var gone = await AnswerAsync(client, canceled.Token, route, version: 0, comment: "Too much");
        Assert.Equal(ErrorCodes.EstimateCanceled, (await ReadAsync(gone, HttpStatusCode.Gone)).GetProperty("code").GetString());
    }

    [Theory]
    [MemberData(nameof(Routes))]
    public async Task After_an_answer_the_Providers_edit_and_delete_are_400_not_draft(string route)
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var linked = await LinkAsync(client);
        using (var answered = await AnswerAsync(client, linked.Token, route, version: 0, comment: "Too much"))
        {
            Assert.Equal(HttpStatusCode.OK, answered.StatusCode);
        }

        using var edit = await SendRawAsync(client, linked.AccessToken, HttpMethod.Put, $"/api/estimates/{linked.EstimateId}", new
        {
            items = new[] { new { name = "Valve", unitPrice = 50m, type = "Material", taxable = false, quantity = 2 } },
            version = 1,
        });
        using var delete = await SendRawAsync(client, linked.AccessToken, HttpMethod.Delete, $"/api/estimates/{linked.EstimateId}?version=1");

        foreach (var response in new[] { edit, delete })
        {
            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
            var error = Assert.Single((await ReadJsonAsync(response)).GetProperty("errors").EnumerateArray());
            Assert.Equal(("id", ErrorCodes.EstimateNotDraft), (error.GetProperty("field").GetString(), error.GetProperty("code").GetString()));
        }
    }

    [Fact]
    public async Task A_signed_in_Providers_token_on_another_Providers_link_is_ignored_and_the_answer_is_saved_as_the_Estimates()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var owner = await LinkAsync(client);
        var other = await LinkAsync(client);

        using var response = await SendRawAsync(client, other.AccessToken, HttpMethod.Post, $"{Url(owner.Token)}/{Approve}", new { version = 0 });

        await ReadAsync(response, HttpStatusCode.OK);
        var estimate = await SendAsync(client, owner.AccessToken, HttpMethod.Get, $"/api/estimates/{owner.EstimateId}");
        Assert.Equal("Approved", estimate.GetProperty("status").GetString());
        Assert.Single(await EventsAsync(factory, owner.EstimateId));
    }

    [Fact]
    public async Task The_answers_share_the_rate_limit_of_the_reads_and_the_next_request_is_429_with_the_three_headers()
    {
        using var factory = await FactoryAsync(settings: new Dictionary<string, string?> { ["RateLimiting:PublicEstimate:PermitLimit"] = "3" });
        using var client = factory.CreateClient();
        var token = EstimateTokenLike();

        using (var read = await client.GetAsync(Url(token)))
        using (var approve = await AnswerAsync(client, token, Approve, version: 0))
        using (var reject = await AnswerAsync(client, token, Reject, version: 0, comment: "Too much"))
        {
            Assert.Equal([HttpStatusCode.NotFound, HttpStatusCode.NotFound, HttpStatusCode.NotFound], new[] { read.StatusCode, approve.StatusCode, reject.StatusCode });
        }

        using var limited = await AnswerAsync(client, token, Approve, version: 0);
        Assert.Equal(HttpStatusCode.TooManyRequests, limited.StatusCode);
        AssertHeaders(limited);
    }

    [Theory]
    [MemberData(nameof(Routes))]
    public void An_answer_has_a_request_size_limit_of_16_KB(string route)
    {
        // The test server does not enforce the limit (Kestrel does), so the limit is checked as endpoint metadata; the answer to
        // a body over it is covered by InvalidModelStateResponseTests.
        using var factory = new ApiFactory();
        var endpoint = factory.Services.GetRequiredService<EndpointDataSource>().Endpoints
            .OfType<RouteEndpoint>()
            .Single(candidate => candidate.RoutePattern.RawText == $"api/public/estimates/{{token}}/{route}");

        Assert.Equal(16 * 1024, endpoint.Metadata.GetMetadata<IRequestSizeLimitMetadata>()!.MaxRequestBodySize);

        // A long paste in the comment is the only way over it, so reject says "too long" under the comment; approve has no field.
        var fieldError = endpoint.Metadata.GetMetadata<OverSizeLimitFieldErrorAttribute>();
        Assert.Equal(
            route == Reject ? ("comment", ErrorCodes.EstimateCommentTooLong) : ((string, string)?)null,
            fieldError is null ? null : (fieldError.Field, fieldError.Code));
    }

    // The setup signs in on the real time (the access token is checked against it); the answer then runs at the given moment,
    // still before the link expires.
    private static void MoveTo(MutableTimeProvider clock, DateTimeOffset utcNow) => clock.Advance(utcNow - clock.GetUtcNow());

    private static Task<HttpResponseMessage> AnswerAsync(HttpClient client, string token, string route, int version, string? comment = null) =>
        client.PostAsJsonAsync($"{Url(token)}/{route}", route == Reject ? (object)new { version, comment } : new { version });

    private static async Task<HttpResponseMessage> SendRawAsync(HttpClient client, string accessToken, HttpMethod method, string path, object? body = null)
    {
        using var request = new HttpRequestMessage(method, path) { Content = body is null ? null : JsonContent.Create(body) };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        return await client.SendAsync(request);
    }

    // Each event as "Type|On|Comment", oldest first.
    private static async Task<List<string>> EventsAsync(ApiFactory factory, Guid estimateId)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        return await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database
            .SqlQuery<string>($"""
                SELECT CONCAT(Type, '|', CONVERT(char(10), [On], 23), '|', Comment) AS Value
                FROM EstimateEvents WHERE EstimateId = {estimateId} ORDER BY OccurredAt, Id
                """)
            .ToListAsync();
    }

    private sealed record Linked(Guid JobId, string Token, Guid EstimateId, string AccessToken);
}