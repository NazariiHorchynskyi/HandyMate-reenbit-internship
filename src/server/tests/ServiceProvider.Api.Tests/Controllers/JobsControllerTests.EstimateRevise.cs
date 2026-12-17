using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;

using Microsoft.AspNetCore.Http.Metadata;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Infrastructure.Persistence;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// <c>POST /api/estimates/{id}/revise</c> (Story 4.11, Design Note 4.11-T1, section 2), with the isolation between Providers: a
/// Not approved Estimate gets new Line items and is a Draft again with its link working for a new 7 days and the version raised
/// by 1; the Customer's page follows the new version; the stored comment is shown only while the Estimate is Not approved. The
/// Customer answers through the public routes.
/// </summary>
public sealed partial class JobsControllerTests
{
    private const string FirstComment = "Can you do $150?";
    private const string SecondComment = "Is $140 ok?";

    [Fact]
    public async Task Revise_returns_200_with_a_Draft_the_new_totals_the_same_link_for_a_new_7_days_version_plus_1_and_the_same_body_as_the_read()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var rejected = await RejectedEstimateAsync(client, provider);
        // The old link still works for 6 more days; Revise starts a new 7 days anyway.
        await MoveLinkTimeBackAsync(factory, rejected.Id, TimeSpan.FromDays(1));

        using var response = await ReviseAsync(client, provider, rejected.Id, 1, EstimateItem("Valve", 40m, "Material", true, 2));

        var revised = await AssertOkNoStoreAsync(response);
        Assert.Equal(EstimatePropertyNames, PropertyNames(revised));
        Assert.Equal(("Draft", 2), (revised.GetProperty("status").GetString(), revised.GetProperty("version").GetInt32()));
        Assert.Equal((80m, 6.60m, 86.60m), (
            revised.GetProperty("subtotal").GetDecimal(),
            revised.GetProperty("tax").GetDecimal(),
            revised.GetProperty("total").GetDecimal()));
        Assert.Empty(ItemIdsOf(revised).Intersect(ItemIdsOf(rejected.Estimate)));
        foreach (var name in new[] { "number", "createdOn", "customerName", "customerPhone", "address", "jobId", "link" })
        {
            Assert.Equal(rejected.Estimate.GetProperty(name).ToString(), revised.GetProperty(name).ToString());
        }

        Assert.Equal(clock.GetUtcNow().AddDays(7), revised.GetProperty("linkExpiresAt").GetDateTimeOffset());
        foreach (var name in new[] { "approvedOn", "notApprovedOn", "customerComment" })
        {
            Assert.Equal(JsonValueKind.Null, revised.GetProperty(name).ValueKind);
        }

        using var read = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(rejected.Id));
        Assert.Equal(revised.ToString(), (await AssertOkNoStoreAsync(read)).ToString());
        var job = await GetJobAsync(client, provider, rejected.JobId);
        Assert.Equal(("Draft", 2), (job.GetProperty("estimate").GetProperty("status").GetString(), job.GetProperty("estimate").GetProperty("version").GetInt32()));
        Assert.Equal(1, await CountEstimateEventsAsync(factory, rejected.Id));
    }

    [Fact]
    public async Task After_Revise_the_Customers_page_sees_the_new_version_and_the_Draft_with_the_new_prices_and_no_answer()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var rejected = await RejectedEstimateAsync(client, provider);
        Assert.Equal(1, await PublicVersionAsync(client, rejected.Token));

        using (var revise = await ReviseAsync(client, provider, rejected.Id, 1, EstimateItem("Valve", 40m, "Material", false, 2)))
        {
            Assert.Equal(HttpStatusCode.OK, revise.StatusCode);
        }

        Assert.Equal(2, await PublicVersionAsync(client, rejected.Token));
        using var page = await client.GetAsync(PublicEstimateUrl(rejected.Token));
        Assert.Equal(HttpStatusCode.OK, page.StatusCode);
        var view = await ReadJsonAsync(page);
        Assert.Equal((2, 80m), (view.GetProperty("version").GetInt32(), view.GetProperty("total").GetDecimal()));
        foreach (var name in new[] { "approvedOn", "notApprovedOn", "customerComment" })
        {
            Assert.Equal(JsonValueKind.Null, view.GetProperty(name).ValueKind);
        }
    }

    [Fact]
    public async Task Revise_after_the_old_link_expired_makes_the_link_work_again_and_the_Customers_page_shows_the_Draft()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var rejected = await RejectedEstimateAsync(client, provider);
        await MoveLinkTimeBackAsync(factory, rejected.Id, TimeSpan.FromDays(8));

        using var response = await ReviseAsync(client, provider, rejected.Id, 1, EstimateItem("Valve", 40m, "Material", true, 2));

        var revised = await AssertOkNoStoreAsync(response);
        Assert.Equal(rejected.Estimate.GetProperty("link").GetString(), revised.GetProperty("link").GetString());
        Assert.Equal(clock.GetUtcNow().AddDays(7), revised.GetProperty("linkExpiresAt").GetDateTimeOffset());
        using var page = await client.GetAsync(PublicEstimateUrl(rejected.Token));
        Assert.Equal(HttpStatusCode.OK, page.StatusCode);
        var view = await ReadJsonAsync(page);
        Assert.Equal((2, JsonValueKind.Null), (view.GetProperty("version").GetInt32(), view.GetProperty("notApprovedOn").ValueKind));
    }

    [Fact]
    public async Task A_second_Reject_after_Revise_replaces_the_comment_on_the_Providers_read_and_the_Customers_page()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var rejected = await RejectedEstimateAsync(client, provider);
        using (var revise = await ReviseAsync(client, provider, rejected.Id, 1, EstimateItem("Valve", 40m, "Material", true, 2)))
        {
            Assert.Equal(HttpStatusCode.OK, revise.StatusCode);
        }

        using (var again = await client.PostAsJsonAsync($"{PublicEstimateUrl(rejected.Token)}/reject", new { version = 2, comment = SecondComment }))
        {
            Assert.Equal(HttpStatusCode.OK, again.StatusCode);
        }

        using var read = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(rejected.Id));
        var estimate = await AssertOkNoStoreAsync(read);
        Assert.Equal(("NotApproved", 3, SecondComment), (
            estimate.GetProperty("status").GetString(),
            estimate.GetProperty("version").GetInt32(),
            estimate.GetProperty("customerComment").GetString()));
        using var page = await client.GetAsync(PublicEstimateUrl(rejected.Token));
        Assert.Equal(SecondComment, (await ReadJsonAsync(page)).GetProperty("customerComment").GetString());
        Assert.Equal(2, await CountEstimateEventsAsync(factory, rejected.Id));
    }

    [Fact]
    public async Task Revise_takes_the_current_tax_settings()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var rejected = await RejectedEstimateAsync(client, provider);
        Assert.Equal(8.25m, rejected.Estimate.GetProperty("taxRate").GetDecimal());
        await SetUpTaxAsync(client, provider, 9m, "VAT");

        using var response = await ReviseAsync(client, provider, rejected.Id, 1, EstimateItem("Valve", 40m, "Material", true, 2));

        var revised = await AssertOkNoStoreAsync(response);
        Assert.Equal(("VAT", 9m, 7.20m, 87.20m), (
            revised.GetProperty("taxName").GetString(),
            revised.GetProperty("taxRate").GetDecimal(),
            revised.GetProperty("tax").GetDecimal(),
            revised.GetProperty("total").GetDecimal()));
    }

    [Fact]
    public async Task Revise_with_the_same_items_as_stored_returns_200_a_Draft_version_plus_1_and_a_new_7_days()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var rejected = await RejectedEstimateAsync(client, provider);
        await MoveLinkTimeBackAsync(factory, rejected.Id, TimeSpan.FromDays(2));

        using var response = await ReviseAsync(client, provider, rejected.Id, 1, EstimateItem("Valve", 45m, "Material", true, 2));

        var revised = await AssertOkNoStoreAsync(response);
        Assert.Equal(("Draft", 2), (revised.GetProperty("status").GetString(), revised.GetProperty("version").GetInt32()));
        Assert.Equal(rejected.Estimate.GetProperty("total").GetDecimal(), revised.GetProperty("total").GetDecimal());
        Assert.Equal(clock.GetUtcNow().AddDays(7), revised.GetProperty("linkExpiresAt").GetDateTimeOffset());
    }

    [Theory]
    [InlineData("Draft")]
    [InlineData("Approved")]
    [InlineData("Canceled")]
    public async Task Revise_of_an_Estimate_that_is_not_NotApproved_returns_not_revisable_on_id_and_changes_nothing(string status)
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, estimate) = await CreateEstimateAsync(client, provider);
        var id = estimate.GetProperty("id").GetGuid();
        var version = 0;
        if (status == "Approved")
        {
            var token = TokenOf(await GenerateLinkAsync(client, provider, id));
            using var approved = await client.PostAsJsonAsync($"{PublicEstimateUrl(token)}/approve", new { version = 0 });
            Assert.Equal(HttpStatusCode.OK, approved.StatusCode);
            version = 1;
        }
        else if (status == "Canceled")
        {
            using var cancel = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version = 0 });
            Assert.Equal(HttpStatusCode.OK, cancel.StatusCode);
            version = 1;
        }

        using var before = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(id));
        var unchanged = (await AssertOkNoStoreAsync(before)).ToString();

        using var response = await ReviseAsync(client, provider, id, version, EstimateItem("Pipe", 20m, "Material", true, 1));

        Assert.Equal([("id", ErrorCodes.EstimateNotRevisable)], await AssertValidationFailedAsync(response));
        using var after = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(id));
        Assert.Equal(unchanged, (await AssertOkNoStoreAsync(after)).ToString());
    }

    [Fact]
    public async Task Revise_with_an_older_version_returns_409_and_changes_nothing()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var rejected = await RejectedEstimateAsync(client, provider);

        using var stale = await ReviseAsync(client, provider, rejected.Id, 0, EstimateItem("Pipe", 20m, "Material", true, 1));

        await AssertChangedElsewhereAsync(stale);
        using var read = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(rejected.Id));
        Assert.Equal(rejected.Estimate.ToString(), (await AssertOkNoStoreAsync(read)).ToString());
    }

    [Fact]
    public async Task Revise_with_bad_items_returns_the_codes_of_the_edit_and_changes_nothing()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var rejected = await RejectedEstimateAsync(client, provider);
        var url = ReviseUrl(rejected.Id);

        using var none = await SendAsync(client, provider, HttpMethod.Post, url, new { items = Array.Empty<object>(), version = 1 });
        using var missing = await SendAsync(client, provider, HttpMethod.Post, url, new { version = 1 });
        using var tooMany = await SendAsync(
            client, provider, HttpMethod.Post, url, new { items = Enumerable.Repeat(EstimateItem("Valve", 45m, "Material", true, 1), 21).ToArray(), version = 1 });
        using var fields = await SendAsync(client, provider, HttpMethod.Post, url, new
        {
            items = new object[] { EstimateItem(" ", 45m, "Material", true, 1), EstimateItem("Valve", 45m, "Material", true, 1000) },
            version = 1,
        });

        Assert.Equal([("items", ErrorCodes.EstimateItemsRequired)], await AssertValidationFailedAsync(none));
        Assert.Equal([("items", ErrorCodes.EstimateItemsRequired)], await AssertValidationFailedAsync(missing));
        Assert.Equal([("items", ErrorCodes.EstimateTooManyItems)], await AssertValidationFailedAsync(tooMany));
        Assert.Equal(
            [("items[0].name", ErrorCodes.EstimateItemNameRequired), ("items[1].quantity", ErrorCodes.EstimateItemQuantityOutOfRange)],
            await AssertValidationFailedAsync(fields));

        await SetUpTaxAsync(client, provider, 0m);
        using var taxable = await ReviseAsync(client, provider, rejected.Id, 1, EstimateItem("Pipe", 20m, "Material", true, 1));
        Assert.Equal([("items", ErrorCodes.EstimateTaxRateRequired)], await AssertValidationFailedAsync(taxable));

        using var read = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(rejected.Id));
        Assert.Equal(rejected.Estimate.ToString(), (await AssertOkNoStoreAsync(read)).ToString());
    }

    [Theory]
    [InlineData("""{"items":[{"name":"Valve","unitPrice":45,"type":"Material","taxable":true,"quantity":1}]}""")]
    [InlineData("""{"items":[{"name":"Valve","unitPrice":45,"type":"Material","taxable":true,"quantity":1}],"version":"1"}""")]
    [InlineData("null")]
    public async Task Revise_without_a_number_version_is_unreadable_and_changes_nothing(string body)
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var rejected = await RejectedEstimateAsync(client, provider);
        using var request = new HttpRequestMessage(HttpMethod.Post, ReviseUrl(rejected.Id)) { Content = new StringContent(body, Encoding.UTF8, "application/json") };
        request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", provider.AccessToken);

        using var response = await client.SendAsync(request);

        await AssertUnreadableBodyAsync(response);
        using var read = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(rejected.Id));
        Assert.Equal(rejected.Estimate.ToString(), (await AssertOkNoStoreAsync(read)).ToString());
    }

    [Fact]
    public async Task Revise_of_another_Providers_Estimate_is_the_same_404_as_a_missing_one_and_nothing_changes()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var owner = await SignUpWithTaxAsync(client);
        var other = await SignUpWithTaxAsync(client);
        var rejected = await RejectedEstimateAsync(client, owner);

        using var foreign = await ReviseAsync(client, other, rejected.Id, 1, EstimateItem("Pipe", 20m, "Material", true, 1));
        using var missing = await ReviseAsync(client, other, Guid.NewGuid(), 1, EstimateItem("Pipe", 20m, "Material", true, 1));

        Assert.Equal(await AssertNotFoundProblemAsync(missing), await AssertNotFoundProblemAsync(foreign));
        using var read = await SendAsync(client, owner, HttpMethod.Get, EstimateUrl(rejected.Id));
        Assert.Equal(rejected.Estimate.ToString(), (await AssertOkNoStoreAsync(read)).ToString());
    }

    [Fact]
    public async Task Revise_requires_a_token()
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();
        using var content = new StringContent("""{"items":[],"version":1}""", Encoding.UTF8, "application/json");

        using var response = await client.PostAsync(ReviseUrl(Guid.NewGuid()), content);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(ErrorCodes.Unauthorized, problem.RootElement.GetProperty("code").GetString());
    }

    [Fact]
    public void Revise_has_the_request_size_limit_of_the_edit()
    {
        // The test server does not enforce the limit (Kestrel does), so the limit is checked as endpoint metadata.
        using var factory = ApiFactory.Shared();
        var endpoint = factory.Services.GetRequiredService<EndpointDataSource>().Endpoints
            .OfType<RouteEndpoint>()
            .Single(candidate => candidate.RoutePattern.RawText == "api/estimates/{id:guid}/revise");

        Assert.Equal(64 * 1024, endpoint.Metadata.GetMetadata<IRequestSizeLimitMetadata>()!.MaxRequestBodySize);
    }

    [Fact]
    public async Task A_revised_Estimate_works_as_any_Draft_Generate_link_keeps_the_link_and_edit_and_delete_work()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var rejected = await RejectedEstimateAsync(client, provider);
        using var response = await ReviseAsync(client, provider, rejected.Id, 1, EstimateItem("Valve", 40m, "Material", true, 2));
        var revised = await AssertOkNoStoreAsync(response);

        var generated = await GenerateLinkAsync(client, provider, rejected.Id);
        Assert.Equal(revised.ToString(), generated.ToString());

        using (var edit = await SendAsync(client, provider, HttpMethod.Put, EstimateUrl(rejected.Id), new { items = new[] { EstimateItem("Pipe", 20m, "Material", true, 1) }, version = 2 }))
        {
            Assert.Equal(3, (await AssertOkNoStoreAsync(edit)).GetProperty("version").GetInt32());
        }

        using var delete = await SendAsync(client, provider, HttpMethod.Delete, $"{EstimateUrl(rejected.Id)}?version=3");
        Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);
    }

    // The comment stays stored after the answer; both reads show it only while NotApprovedOn is set (Design Note 4.11-T1,
    // decision 3, the human's decision of 2026-12-07). The row is changed the way a revise or an approval leaves it: no NotApprovedOn.
    [Theory]
    [InlineData("Draft")]
    [InlineData("Approved")]
    public async Task A_stored_comment_is_shown_by_both_reads_only_while_the_Estimate_is_NotApproved(string status)
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var rejected = await RejectedEstimateAsync(client, provider);
        await SetStatusWithoutAnswerDayAsync(factory, rejected.Id, status);

        using var read = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(rejected.Id));
        using var page = await client.GetAsync(PublicEstimateUrl(rejected.Token));

        Assert.Equal(JsonValueKind.Null, (await AssertOkNoStoreAsync(read)).GetProperty("customerComment").ValueKind);
        Assert.Equal(HttpStatusCode.OK, page.StatusCode);
        Assert.Equal(JsonValueKind.Null, (await ReadJsonAsync(page)).GetProperty("customerComment").ValueKind);
    }

    // 4.8-T1 decision 9: Cancel keeps the answer, so the Provider still sees why the Customer said no.
    [Fact]
    public async Task A_rejected_then_Canceled_Estimate_still_shows_the_answer_day_and_the_comment_to_the_Provider()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var rejected = await RejectedEstimateAsync(client, provider);
        using (var cancel = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(rejected.JobId), new { version = 0 }))
        {
            Assert.Equal(HttpStatusCode.OK, cancel.StatusCode);
        }

        using var read = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(rejected.Id));

        var canceled = await AssertOkNoStoreAsync(read);
        Assert.Equal(("Canceled", FirstComment), (canceled.GetProperty("status").GetString(), canceled.GetProperty("customerComment").GetString()));
        Assert.Equal(rejected.Estimate.GetProperty("notApprovedOn").GetString(), canceled.GetProperty("notApprovedOn").GetString());
        Assert.NotNull(canceled.GetProperty("notApprovedOn").GetString());
    }

    // Design Note 4.11-T1, risk 2: a Customer's page still open on the old prices can't approve them.
    [Fact]
    public async Task After_Revise_an_Approve_from_the_link_with_the_old_version_is_409_changed_elsewhere_and_nothing_changes()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var rejected = await RejectedEstimateAsync(client, provider);
        using var revise = await ReviseAsync(client, provider, rejected.Id, 1, EstimateItem("Valve", 40m, "Material", true, 2));
        var revised = await AssertOkNoStoreAsync(revise);

        using var approve = await client.PostAsJsonAsync($"{PublicEstimateUrl(rejected.Token)}/approve", new { version = 1 });

        Assert.Equal(HttpStatusCode.Conflict, approve.StatusCode);
        Assert.Equal(ErrorCodes.ChangedElsewhere, (await ReadJsonAsync(approve)).GetProperty("code").GetString());
        using var read = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(rejected.Id));
        Assert.Equal(revised.ToString(), (await AssertOkNoStoreAsync(read)).ToString());
        Assert.Equal(1, await CountEstimateEventsAsync(factory, rejected.Id));
    }

    // A revise clears NotApprovedOn, so a Cancel after it shows no old answer (Design Note 4.11-T1, decision 3).
    [Fact]
    public async Task A_revised_then_Canceled_Estimate_shows_no_answer_day_and_no_comment()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var rejected = await RejectedEstimateAsync(client, provider);
        using (var revise = await ReviseAsync(client, provider, rejected.Id, 1, EstimateItem("Valve", 40m, "Material", true, 2)))
        {
            Assert.Equal(HttpStatusCode.OK, revise.StatusCode);
        }

        using (var cancel = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(rejected.JobId), new { version = 0 }))
        {
            Assert.Equal(HttpStatusCode.OK, cancel.StatusCode);
        }

        using var read = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(rejected.Id));

        var canceled = await AssertOkNoStoreAsync(read);
        Assert.Equal("Canceled", canceled.GetProperty("status").GetString());
        Assert.Equal(JsonValueKind.Null, canceled.GetProperty("notApprovedOn").ValueKind);
        Assert.Equal(JsonValueKind.Null, canceled.GetProperty("customerComment").ValueKind);
    }

    [Fact]
    public async Task A_revised_then_Approved_Estimate_shows_the_approval_and_no_old_comment_on_both_reads()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var rejected = await RejectedEstimateAsync(client, provider);
        using (var revise = await ReviseAsync(client, provider, rejected.Id, 1, EstimateItem("Valve", 40m, "Material", true, 2)))
        {
            Assert.Equal(HttpStatusCode.OK, revise.StatusCode);
        }

        using (var approve = await client.PostAsJsonAsync($"{PublicEstimateUrl(rejected.Token)}/approve", new { version = 2 }))
        {
            Assert.Equal(HttpStatusCode.OK, approve.StatusCode);
        }

        using var read = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(rejected.Id));
        using var page = await client.GetAsync(PublicEstimateUrl(rejected.Token));

        var approved = await AssertOkNoStoreAsync(read);
        Assert.Equal("Approved", approved.GetProperty("status").GetString());
        Assert.Equal(HttpStatusCode.OK, page.StatusCode);
        foreach (var answer in new[] { approved, await ReadJsonAsync(page) })
        {
            Assert.NotNull(answer.GetProperty("approvedOn").GetString());
            Assert.Equal(JsonValueKind.Null, answer.GetProperty("notApprovedOn").ValueKind);
            Assert.Equal(JsonValueKind.Null, answer.GetProperty("customerComment").ValueKind);
        }
    }

    private static string ReviseUrl(Guid estimateId) => $"{EstimateUrl(estimateId)}/revise";

    private static string PublicEstimateUrl(string token) => $"/api/public/estimates/{token}";

    // The token is the last part of the Customer's link.
    private static string TokenOf(JsonElement estimate) => new Uri(estimate.GetProperty("link").GetString()!).Segments[^1];

    private static Task<HttpResponseMessage> ReviseAsync(HttpClient client, SignedUpProvider provider, Guid estimateId, int version, params object[] items) =>
        SendAsync(client, provider, HttpMethod.Post, ReviseUrl(estimateId), new { items, version });

    /// <summary>Makes an Estimate with its link and has the Customer reject it from the link; it is Not approved at version 1.</summary>
    private static async Task<RejectedEstimate> RejectedEstimateAsync(HttpClient client, SignedUpProvider provider)
    {
        var (jobId, created) = await CreateEstimateAsync(client, provider);
        var id = created.GetProperty("id").GetGuid();
        var token = TokenOf(await GenerateLinkAsync(client, provider, id));
        using (var reject = await client.PostAsJsonAsync($"{PublicEstimateUrl(token)}/reject", new { version = 0, comment = FirstComment }))
        {
            Assert.Equal(HttpStatusCode.OK, reject.StatusCode);
        }

        using var read = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(id));
        var estimate = await AssertOkNoStoreAsync(read);
        Assert.Equal(("NotApproved", 1, FirstComment), (
            estimate.GetProperty("status").GetString(),
            estimate.GetProperty("version").GetInt32(),
            estimate.GetProperty("customerComment").GetString()));
        return new RejectedEstimate(jobId, id, token, estimate);
    }

    private static async Task<int> PublicVersionAsync(HttpClient client, string token)
    {
        using var response = await client.GetAsync($"{PublicEstimateUrl(token)}/version");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await ReadJsonAsync(response)).GetProperty("version").GetInt32();
    }

    // The status as given with no answer day, as a revise (Draft) or an approval (Approved) leaves it; the comment stays in the row.
    private static async Task SetStatusWithoutAnswerDayAsync(ApiFactory factory, Guid estimateId, string status)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await dbContext.Database.ExecuteSqlAsync($"UPDATE Estimates SET Status = {status}, NotApprovedOn = NULL WHERE Id = {estimateId}");
    }

    private static async Task<int> CountEstimateEventsAsync(ApiFactory factory, Guid estimateId)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        return await dbContext.Database
            .SqlQuery<int>($"SELECT COUNT(*) AS [Value] FROM EstimateEvents WHERE EstimateId = {estimateId}")
            .SingleAsync();
    }

    private sealed record RejectedEstimate(Guid JobId, Guid Id, string Token, JsonElement Estimate);
}