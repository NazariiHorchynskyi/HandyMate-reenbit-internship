using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// <c>GET /api/estimates-and-invoices/news</c> and <c>POST /api/estimates-and-invoices/{tab}/seen</c> (Story 6.7, Design Note
/// 6.7-T1): the dot of each tab, "opened now" clearing only its own, an unknown tab as 404, the isolation between Providers and
/// 401 without a token. The link flows are the ones of <see cref="NotificationsControllerTests"/>.
/// </summary>
public sealed partial class NotificationsControllerTests
{
    private const string NewsUrl = "/api/estimates-and-invoices/news";

    [Fact]
    public async Task A_new_Provider_has_no_dots_and_each_answer_lights_only_its_own_tab()
    {
        using var factory = await FactoryAsync();
        using var client = factory.CreateClient();
        var estimate = await MakeEstimateLinkAsync(client);

        Assert.Equal((false, false), await NewsAsync(client, estimate.AccessToken));

        await PostAsync(client, $"/api/public/estimates/{estimate.Token}/approve", new { version = 0 });
        Assert.Equal((true, false), await NewsAsync(client, estimate.AccessToken));

        var invoice = await MakeInvoiceLinkAsync(client, estimate.AccessToken);
        await PostAsync(client, $"/api/public/invoices/{invoice.Token}/pay", new { version = 0 });
        Assert.Equal((true, true), await NewsAsync(client, estimate.AccessToken));
    }

    [Fact]
    public async Task Seen_clears_only_that_tab_and_a_later_answer_brings_its_dot_back()
    {
        using var factory = await FactoryAsync();
        using var client = factory.CreateClient();
        var estimate = await MakeEstimateLinkAsync(client);
        var invoice = await MakeInvoiceLinkAsync(client, estimate.AccessToken);
        await PostAsync(client, $"/api/public/estimates/{estimate.Token}/approve", new { version = 0 });
        await PostAsync(client, $"/api/public/invoices/{invoice.Token}/pay", new { version = 0 });

        await SeenAsync(client, estimate.AccessToken, "estimates");

        Assert.Equal((false, true), await NewsAsync(client, estimate.AccessToken));

        var second = await MakeEstimateLinkAsync(client, estimate.AccessToken);
        await PostAsync(client, $"/api/public/estimates/{second.Token}/reject", new { version = 0, comment = "Can you do $150?" });
        Assert.Equal((true, true), await NewsAsync(client, estimate.AccessToken));
    }

    [Fact]
    public async Task Reading_the_notifications_list_leaves_both_dots_alone_and_seen_leaves_the_list_alone()
    {
        using var factory = await FactoryAsync();
        using var client = factory.CreateClient();
        var estimate = await MakeEstimateLinkAsync(client);
        await PostAsync(client, $"/api/public/estimates/{estimate.Token}/approve", new { version = 0 });

        Assert.Single(await OpenAsync(client, estimate.AccessToken));
        Assert.Equal((true, false), await NewsAsync(client, estimate.AccessToken));

        await SeenAsync(client, estimate.AccessToken, "estimates");
        await SeenAsync(client, estimate.AccessToken, "invoices");
        var invoice = await MakeInvoiceLinkAsync(client, estimate.AccessToken);
        await PostAsync(client, $"/api/public/invoices/{invoice.Token}/pay", new { version = 0 });
        Assert.Equal(["InvoicePaid"], (await ListAsync(client, estimate.AccessToken)).Select(card => card.GetProperty("type").GetString()));
    }

    [Theory]
    [InlineData("jobs")]
    [InlineData("Estimates")]
    [InlineData("customers")]
    public async Task An_unknown_tab_is_404_problem_json(string tab)
    {
        using var factory = await FactoryAsync();
        using var client = factory.CreateClient();
        var estimate = await MakeEstimateLinkAsync(client);

        using var response = await SendAsync(client, estimate.AccessToken, HttpMethod.Post, $"/api/estimates-and-invoices/{tab}/seen");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal(ApiProblems.ContentType, response.Content.Headers.ContentType?.MediaType);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(ErrorCodes.NotFound, problem.RootElement.GetProperty("code").GetString());
    }

    [Fact]
    public async Task A_second_Provider_clears_only_its_own_tabs()
    {
        using var factory = await FactoryAsync();
        using var client = factory.CreateClient();
        var providerA = await MakeEstimateLinkAsync(client);
        var providerB = await MakeEstimateLinkAsync(client);
        await PostAsync(client, $"/api/public/estimates/{providerA.Token}/approve", new { version = 0 });
        await PostAsync(client, $"/api/public/estimates/{providerB.Token}/approve", new { version = 0 });

        await SeenAsync(client, providerB.AccessToken, "estimates");

        Assert.Equal((false, false), await NewsAsync(client, providerB.AccessToken));
        Assert.Equal((true, false), await NewsAsync(client, providerA.AccessToken));
    }

    [Fact]
    public async Task Both_tab_endpoints_without_a_token_are_401()
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();

        using var news = await client.GetAsync(new Uri(NewsUrl, UriKind.Relative));
        using var seen = await client.PostAsync(new Uri("/api/estimates-and-invoices/estimates/seen", UriKind.Relative), content: null);

        foreach (var response in new[] { news, seen })
        {
            Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
            using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
            Assert.Equal(ErrorCodes.Unauthorized, problem.RootElement.GetProperty("code").GetString());
        }
    }

    private static async Task<(bool Estimates, bool Invoices)> NewsAsync(HttpClient client, string accessToken)
    {
        using var response = await SendAsync(client, accessToken, HttpMethod.Get, NewsUrl);
        var news = await ReadOkAsync(response);
        Assert.Equal(["estimates", "invoices"], PropertyNames(news));
        return (news.GetProperty("estimates").GetBoolean(), news.GetProperty("invoices").GetBoolean());
    }

    private static async Task SeenAsync(HttpClient client, string accessToken, string tab)
    {
        using var response = await SendAsync(client, accessToken, HttpMethod.Post, $"/api/estimates-and-invoices/{tab}/seen");
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        Assert.Empty(await response.Content.ReadAsStringAsync());
    }
}