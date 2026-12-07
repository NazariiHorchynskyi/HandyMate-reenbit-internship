using System.Net;
using System.Text.Json;

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// <c>POST /api/estimates/{id}/link</c> and the link in the Estimate read (Story 4.6, Design Note 4.6-T1, section 2), with the
/// isolation between Providers. The API runs on a fixed clock; "7 days later" moves the stored link time back by 7 days, so the
/// access tokens stay valid.
/// </summary>
public sealed partial class JobsControllerTests
{
    private const string LinkPattern = "^https://app\\.example\\.com/e/[A-Za-z0-9_-]{22}$";

    [Fact]
    public async Task A_new_Estimate_has_no_link_and_GenerateLink_returns_200_with_the_link_and_now_plus_7_days_and_the_same_body_as_the_read()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (_, estimate) = await CreateEstimateAsync(client, provider);
        var id = estimate.GetProperty("id").GetGuid();
        Assert.Equal(EstimatePropertyNames, PropertyNames(estimate));
        foreach (var name in new[] { "link", "linkExpiresAt", "approvedOn", "notApprovedOn", "customerComment" })
        {
            Assert.Equal(JsonValueKind.Null, estimate.GetProperty(name).ValueKind);
        }

        using var response = await SendAsync(client, provider, HttpMethod.Post, LinkUrl(id));

        var generated = await AssertOkNoStoreAsync(response);
        Assert.Equal(EstimatePropertyNames, PropertyNames(generated));
        Assert.Equal(JsonValueKind.Null, generated.GetProperty("approvedOn").ValueKind);
        Assert.Equal(JsonValueKind.Null, generated.GetProperty("notApprovedOn").ValueKind);
        Assert.Equal(JsonValueKind.Null, generated.GetProperty("customerComment").ValueKind);
        Assert.Matches(LinkPattern, generated.GetProperty("link").GetString()!);
        Assert.Equal(clock.GetUtcNow().AddDays(7), generated.GetProperty("linkExpiresAt").GetDateTimeOffset());
        foreach (var name in new[] { "number", "status", "version", "total", "items" })
        {
            Assert.Equal(estimate.GetProperty(name).ToString(), generated.GetProperty(name).ToString());
        }

        using var read = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(id));
        Assert.Equal(generated.ToString(), (await AssertOkNoStoreAsync(read)).ToString());
    }

    [Fact]
    public async Task Two_Estimates_get_different_links()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (_, first) = await CreateEstimateAsync(client, provider);
        var (_, second) = await CreateEstimateAsync(client, provider);

        var firstLink = await GenerateLinkAsync(client, provider, first.GetProperty("id").GetGuid());
        var secondLink = await GenerateLinkAsync(client, provider, second.GetProperty("id").GetGuid());

        Assert.NotEqual(firstLink.GetProperty("link").GetString(), secondLink.GetProperty("link").GetString());
    }

    [Fact]
    public async Task GenerateLink_again_while_it_works_returns_the_same_link_and_time()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (_, estimate) = await CreateEstimateAsync(client, provider);
        var id = estimate.GetProperty("id").GetGuid();
        var first = await GenerateLinkAsync(client, provider, id);

        var again = await GenerateLinkAsync(client, provider, id);

        Assert.Equal(first.ToString(), again.ToString());
    }

    [Fact]
    public async Task GenerateLink_after_7_days_keeps_the_token_starts_a_new_7_days_and_keeps_the_number_status_and_version()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (_, estimate) = await CreateEstimateAsync(client, provider);
        var id = estimate.GetProperty("id").GetGuid();
        var first = await GenerateLinkAsync(client, provider, id);
        await MoveLinkTimeBackAsync(factory, id, TimeSpan.FromDays(7));

        var renewed = await GenerateLinkAsync(client, provider, id);

        Assert.Equal(first.GetProperty("link").GetString(), renewed.GetProperty("link").GetString());
        Assert.Equal(clock.GetUtcNow().AddDays(7), renewed.GetProperty("linkExpiresAt").GetDateTimeOffset());
        Assert.Equal(
            ("E-0001", "Draft", 0),
            (renewed.GetProperty("number").GetString(), renewed.GetProperty("status").GetString(), renewed.GetProperty("version").GetInt32()));
    }

    [Fact]
    public async Task The_read_7_days_after_Generate_has_no_link_and_keeps_the_link_time()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (_, estimate) = await CreateEstimateAsync(client, provider);
        var id = estimate.GetProperty("id").GetGuid();
        await GenerateLinkAsync(client, provider, id);
        await MoveLinkTimeBackAsync(factory, id, TimeSpan.FromDays(7));

        using var read = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(id));

        var expired = await AssertOkNoStoreAsync(read);
        Assert.Equal(JsonValueKind.Null, expired.GetProperty("link").ValueKind);
        Assert.Equal(clock.GetUtcNow(), expired.GetProperty("linkExpiresAt").GetDateTimeOffset());
    }

    [Fact]
    public async Task Edit_keeps_the_link()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (_, estimate) = await CreateEstimateAsync(client, provider);
        var id = estimate.GetProperty("id").GetGuid();
        var generated = await GenerateLinkAsync(client, provider, id);

        using var response = await SendAsync(client, provider, HttpMethod.Put, EstimateUrl(id), new
        {
            items = new[] { EstimateItem("Pipe", 20m, "Material", true, 3) },
            version = 0,
        });

        var edited = await AssertOkNoStoreAsync(response);
        Assert.Equal(1, edited.GetProperty("version").GetInt32());
        Assert.Equal(generated.GetProperty("link").GetString(), edited.GetProperty("link").GetString());
        Assert.Equal(generated.GetProperty("linkExpiresAt").GetDateTimeOffset(), edited.GetProperty("linkExpiresAt").GetDateTimeOffset());
    }

    [Fact]
    public async Task Delete_after_Generate_removes_the_Estimate_with_its_token()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (_, estimate) = await CreateEstimateAsync(client, provider);
        var id = estimate.GetProperty("id").GetGuid();
        await GenerateLinkAsync(client, provider, id);

        using (var delete = await SendAsync(client, provider, HttpMethod.Delete, $"{EstimateUrl(id)}?version=0"))
        {
            Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);
        }

        Assert.Equal(0, await CountLinkTokensAsync(factory, provider));
        using var again = await SendAsync(client, provider, HttpMethod.Post, LinkUrl(id));
        await AssertNotFoundProblemAsync(again);
    }

    [Theory]
    [InlineData("Approved")]
    [InlineData("NotApproved")]
    public async Task GenerateLink_on_an_answered_Estimate_returns_not_draft_on_id_and_stores_no_link(string status)
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (_, estimate) = await CreateEstimateAsync(client, provider);
        var id = estimate.GetProperty("id").GetGuid();
        await SetEstimateStatusAsync(factory, id, status);

        using var response = await SendAsync(client, provider, HttpMethod.Post, LinkUrl(id));

        Assert.Equal([("id", ErrorCodes.EstimateNotDraft)], await AssertValidationFailedAsync(response));
        Assert.Equal(0, await CountLinkTokensAsync(factory, provider));
    }

    [Fact]
    public async Task GenerateLink_on_a_Canceled_Estimate_returns_not_draft_on_id()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, estimate) = await CreateEstimateAsync(client, provider);
        using (var cancel = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version = 0 }))
        {
            Assert.Equal(HttpStatusCode.OK, cancel.StatusCode);
        }

        using var response = await SendAsync(client, provider, HttpMethod.Post, LinkUrl(estimate.GetProperty("id").GetGuid()));

        Assert.Equal([("id", ErrorCodes.EstimateNotDraft)], await AssertValidationFailedAsync(response));
        Assert.Equal(0, await CountLinkTokensAsync(factory, provider));
    }

    // Review of PR #426: a Canceled Estimate's link stops working at once. The BA's decision (4 Dec 2026): back to Draft with
    // its Job, the link still does not work until the next Generate link.
    [Fact]
    public async Task A_working_link_stops_at_Cancel_stays_stopped_after_Move_to_Active_and_Generate_gives_the_same_token_for_7_days_from_now()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, estimate) = await CreateEstimateAsync(client, provider);
        var id = estimate.GetProperty("id").GetGuid();
        var generated = await GenerateLinkAsync(client, provider, id);
        using (var cancel = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version = 0 }))
        {
            Assert.Equal(HttpStatusCode.OK, cancel.StatusCode);
        }

        using (var read = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(id)))
        {
            var canceled = await AssertOkNoStoreAsync(read);
            Assert.Equal("Canceled", canceled.GetProperty("status").GetString());
            Assert.Equal(JsonValueKind.Null, canceled.GetProperty("link").ValueKind);
            Assert.Equal(JsonValueKind.Null, canceled.GetProperty("linkExpiresAt").ValueKind);
        }

        using (var active = await SendAsync(client, provider, HttpMethod.Post, MoveToActiveUrl(jobId), new { version = 1 }))
        {
            Assert.Equal(HttpStatusCode.OK, active.StatusCode);
        }

        using (var read = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(id)))
        {
            var draft = await AssertOkNoStoreAsync(read);
            Assert.Equal(("Draft", "E-0001"), (draft.GetProperty("status").GetString(), draft.GetProperty("number").GetString()));
            Assert.Equal(JsonValueKind.Null, draft.GetProperty("link").ValueKind);
            Assert.Equal(JsonValueKind.Null, draft.GetProperty("linkExpiresAt").ValueKind);
        }

        var renewed = await GenerateLinkAsync(client, provider, id);
        Assert.Equal(generated.GetProperty("link").GetString(), renewed.GetProperty("link").GetString());
        Assert.Equal(clock.GetUtcNow().AddDays(7), renewed.GetProperty("linkExpiresAt").GetDateTimeOffset());
    }

    [Fact]
    public async Task Another_Providers_Estimate_is_not_found_for_Generate_and_gets_no_link()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var owner = await SignUpWithTaxAsync(client);
        var other = await SignUpWithTaxAsync(client);
        var (_, estimate) = await CreateEstimateAsync(client, owner);
        var id = estimate.GetProperty("id").GetGuid();

        using var generate = await SendAsync(client, other, HttpMethod.Post, LinkUrl(id));
        using var missing = await SendAsync(client, other, HttpMethod.Post, LinkUrl(Guid.NewGuid()));

        Assert.Equal(await AssertNotFoundProblemAsync(missing), await AssertNotFoundProblemAsync(generate));
        Assert.Equal(0, await CountLinkTokensAsync(factory, owner));
    }

    [Fact]
    public async Task GenerateLink_requires_a_token()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (_, estimate) = await CreateEstimateAsync(client, provider);

        using var response = await client.PostAsync(LinkUrl(estimate.GetProperty("id").GetGuid()), null);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal(0, await CountLinkTokensAsync(factory, provider));
    }

    [Fact]
    public async Task GenerateLink_sends_nothing_to_the_Customer()
    {
        var emailSender = new RecordingEmailSender();
        using var factory = new ApiFactory(emailSender: emailSender, connectionString: await SqlServerTestDatabase.GetConnectionStringAsync());
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (_, estimate) = await CreateEstimateAsync(client, provider);
        var sentBefore = emailSender.Sent.Count;

        await GenerateLinkAsync(client, provider, estimate.GetProperty("id").GetGuid());

        Assert.Equal(sentBefore, emailSender.Sent.Count);
    }

    private static string LinkUrl(Guid estimateId) => $"{EstimateUrl(estimateId)}/link";

    private static async Task<JsonElement> GenerateLinkAsync(HttpClient client, SignedUpProvider provider, Guid estimateId)
    {
        using var response = await SendAsync(client, provider, HttpMethod.Post, LinkUrl(estimateId));
        return await AssertOkNoStoreAsync(response);
    }

    // Seven days pass for the link only: the clock of the API and the access tokens stay where they are.
    private static async Task MoveLinkTimeBackAsync(ApiFactory factory, Guid estimateId, TimeSpan time)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var seconds = (int)time.TotalSeconds;
        await dbContext.Database.ExecuteSqlAsync(
            $"UPDATE Estimates SET LinkExpiresAt = DATEADD(second, -{seconds}, LinkExpiresAt) WHERE Id = {estimateId}");
    }

    /// <summary>The Provider's Estimates with a token in the database, read past the API.</summary>
    private static async Task<int> CountLinkTokensAsync(ApiFactory factory, SignedUpProvider provider)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        return await dbContext.Database
            .SqlQuery<int>($"SELECT COUNT(*) AS [Value] FROM Estimates WHERE ProviderId = {provider.Id} AND LinkToken IS NOT NULL")
            .SingleAsync();
    }
}