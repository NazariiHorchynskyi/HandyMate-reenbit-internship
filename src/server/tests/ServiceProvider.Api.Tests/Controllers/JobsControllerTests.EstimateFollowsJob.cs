using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// The Estimate follows its Job through the real actions (Story 4.12, Design Note 4.12-T1): the Customer answers from the link,
/// then Cancel job, Move to Active, Generate link and Delete job, each seen by the Provider and by the Customer's link.
/// </summary>
public sealed partial class JobsControllerTests
{
    private const string ApproveRoute = "approve";
    private const string RejectRoute = "reject";

    [Theory]
    [InlineData(ApproveRoute)]
    [InlineData(RejectRoute)]
    public async Task An_answered_Estimate_is_canceled_with_its_Job_comes_back_a_Draft_without_the_answer_and_its_link_works_again_only_after_Generate(string route)
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, estimate) = await CreateEstimateAsync(client, provider);
        var id = estimate.GetProperty("id").GetGuid();
        var link = (await GenerateLinkAsync(client, provider, id)).GetProperty("link").GetString()!;
        var token = link[(link.LastIndexOf('/') + 1)..];
        using (var answer = await AnswerFromLinkAsync(client, token, route, version: 0))
        {
            Assert.Equal(HttpStatusCode.OK, answer.StatusCode);
        }

        using (var cancel = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version = 0 }))
        {
            var job = await AssertOkNoStoreAsync(cancel);
            Assert.Equal("Canceled", job.GetProperty("estimate").GetProperty("status").GetString());
        }

        await AssertPublicProblemAsync(client, token, HttpStatusCode.Gone, ErrorCodes.EstimateCanceled);
        using (var canceledPoll = await client.GetAsync($"{PublicUrl(token)}/version"))
        {
            Assert.Equal(HttpStatusCode.Gone, canceledPoll.StatusCode);
        }

        using (var moved = await SendAsync(client, provider, HttpMethod.Post, MoveToActiveUrl(jobId), new { version = 1 }))
        {
            var job = await AssertOkNoStoreAsync(moved);
            Assert.Equal("Draft", job.GetProperty("estimate").GetProperty("status").GetString());
        }

        using (var read = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(id)))
        {
            var draft = await AssertOkNoStoreAsync(read);
            Assert.Equal("Draft", draft.GetProperty("status").GetString());
            foreach (var name in new[] { "approvedOn", "notApprovedOn", "customerComment", "link", "linkExpiresAt" })
            {
                Assert.Equal(JsonValueKind.Null, draft.GetProperty(name).ValueKind);
            }
        }

        await AssertPublicProblemAsync(client, token, HttpStatusCode.NotFound, ErrorCodes.EstimateLinkExpired, "/version");
        Assert.Equal(1, await CountEventsAsync(factory, id));

        Assert.Equal(link, (await GenerateLinkAsync(client, provider, id)).GetProperty("link").GetString());
        using (var page = await client.GetAsync(PublicUrl(token)))
        {
            Assert.Equal(HttpStatusCode.OK, page.StatusCode);
            var view = await ReadJsonAsync(page);
            foreach (var name in new[] { "approvedOn", "notApprovedOn", "customerComment" })
            {
                Assert.Equal(JsonValueKind.Null, view.GetProperty(name).ValueKind);
            }

            Assert.Equal(3, view.GetProperty("version").GetInt32());
        }

        using (var again = await AnswerFromLinkAsync(client, token, route, version: 3))
        {
            Assert.Equal(HttpStatusCode.OK, again.StatusCode);
        }

        using var answered = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(id));
        var expected = route == ApproveRoute ? "Approved" : "NotApproved";
        Assert.Equal(expected, (await AssertOkNoStoreAsync(answered)).GetProperty("status").GetString());
        Assert.Equal(2, await CountEventsAsync(factory, id));
    }

    [Fact]
    public async Task Delete_job_of_a_Draft_with_a_link_and_events_from_an_earlier_answer_removes_them_all_and_the_old_link_has_expired()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, estimate) = await CreateEstimateAsync(client, provider);
        var id = estimate.GetProperty("id").GetGuid();
        var link = (await GenerateLinkAsync(client, provider, id)).GetProperty("link").GetString()!;
        var token = link[(link.LastIndexOf('/') + 1)..];
        using (var answer = await AnswerFromLinkAsync(client, token, ApproveRoute, version: 0))
        {
            Assert.Equal(HttpStatusCode.OK, answer.StatusCode);
        }

        using (var cancel = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version = 0 }))
        {
            Assert.Equal(HttpStatusCode.OK, cancel.StatusCode);
        }

        using (var moved = await SendAsync(client, provider, HttpMethod.Post, MoveToActiveUrl(jobId), new { version = 1 }))
        {
            Assert.Equal(HttpStatusCode.OK, moved.StatusCode);
        }

        await GenerateLinkAsync(client, provider, id);
        using (var read = await SendAsync(client, provider, HttpMethod.Get, JobUrl(jobId)))
        {
            var job = await AssertOkNoStoreAsync(read);
            Assert.True(job.GetProperty("canBeDeleted").GetBoolean());
            Assert.True(job.GetProperty("hasDraftDocuments").GetBoolean());
        }

        Assert.Equal(1, await CountEventsAsync(factory, id));

        using var response = await SendAsync(client, provider, HttpMethod.Delete, JobUrl(jobId));

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        using (var gone = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(id)))
        {
            await AssertNotFoundProblemAsync(gone);
        }

        Assert.Equal((0, 0, 0), (await CountEstimatesAsync(factory, provider), await CountLineItemsAsync(factory, provider), await CountEventsAsync(factory, id)));
        using (var job = await SendAsync(client, provider, HttpMethod.Get, JobUrl(jobId)))
        {
            await AssertNotFoundProblemAsync(job);
        }

        await AssertPublicProblemAsync(client, token, HttpStatusCode.NotFound, ErrorCodes.EstimateLinkExpired);
        await AssertPublicProblemAsync(client, token, HttpStatusCode.NotFound, ErrorCodes.EstimateLinkExpired, "/version");
    }

    private static string PublicUrl(string token) => $"/api/public/estimates/{token}";

    private static Task<HttpResponseMessage> AnswerFromLinkAsync(HttpClient client, string token, string route, int version) =>
        client.PostAsJsonAsync(
            $"{PublicUrl(token)}/{route}",
            route == RejectRoute ? (object)new { version, comment = "Can you do it for less?" } : new { version });

    private static async Task AssertPublicProblemAsync(HttpClient client, string token, HttpStatusCode status, string code, string route = "")
    {
        using var response = await client.GetAsync(PublicUrl(token) + route);
        Assert.Equal(status, response.StatusCode);
        Assert.Equal(code, (await ReadJsonAsync(response)).GetProperty("code").GetString());
    }

    private static async Task<int> CountEventsAsync(ApiFactory factory, Guid estimateId)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        return await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database
            .SqlQuery<int>($"SELECT COUNT(*) AS [Value] FROM EstimateEvents WHERE EstimateId = {estimateId}")
            .SingleAsync();
    }
}