using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary><c>GET /api/public/estimates/{token}</c> and <c>/version</c> (Story 4.7, Design Note 4.7-T1): anonymous, one 404 and 410, the three headers on every answer, one rate limit.</summary>
public sealed partial class PublicEstimatesControllerTests
{
    private const string Password = "Password1";
    private const string TimeZoneId = "America/Chicago";
    private static readonly string[] ItemNames = ["name", "quantity", "taxable", "type", "unitPrice"];
    private static readonly string[] VersionNames = ["version"];
    private static readonly string[] ViewNames =
        ["approvedOn", "company", "createdOn", "customer", "customerComment", "items", "jobTitle", "notApprovedOn", "number", "subtotal", "tax", "taxName", "taxRate", "total", "version"];

    [Fact]
    public async Task A_working_link_returns_200_with_the_Customer_view_only_and_the_version_route_the_same_version()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await FactoryAsync(clock);
        using var client = factory.CreateClient();
        var (jobId, token, _, accessToken) = await LinkAsync(client);

        // An Expense of the Job is the Provider's own (Story 6.4): the Customer never sees it or the profit.
        await SendAsync(client, accessToken, HttpMethod.Post, $"/api/jobs/{jobId}/expenses", new { name = "Dumpster rental", amount = 60m });

        using var response = await client.GetAsync(Url(token));
        using var version = await client.GetAsync($"{Url(token)}/version");

        var view = await ReadAsync(response, HttpStatusCode.OK);
        Assert.Equal(ViewNames, Names(view));
        Assert.Equal(("E-0001", "Fix kitchen sink"), (view.GetProperty("number").GetString(), view.GetProperty("jobTitle").GetString()));
        Assert.Equal("Linda", view.GetProperty("customer").GetProperty("name").GetString());
        Assert.Equal(90m, view.GetProperty("subtotal").GetDecimal());
        Assert.Equal(JsonValueKind.Null, view.GetProperty("approvedOn").ValueKind);
        var items = view.GetProperty("items").EnumerateArray().Single();
        Assert.Equal(ItemNames, Names(items));
        var raw = view.ToString();
        foreach (var forbidden in new[] { "status", "notes", "email", "expense", "dumpster", "profit", "\"id\"" })
        {
            Assert.DoesNotContain(forbidden, raw, StringComparison.OrdinalIgnoreCase);
        }

        var poll = await ReadAsync(version, HttpStatusCode.OK);
        Assert.Equal(view.GetProperty("version").GetInt32(), poll.GetProperty("version").GetInt32());
        Assert.Equal(VersionNames, Names(poll));
    }

    [Fact]
    public async Task The_Customer_view_carries_the_stored_tax_and_total()
    {
        using var factory = await FactoryAsync();
        using var client = factory.CreateClient();
        var (_, token, estimateId) = await MakeLinkAsync(client);
        await ExecuteAsync(factory, $"UPDATE Estimates SET TaxName = 'Sales tax', TaxRate = 8.875, Tax = 7.99, Total = 97.99 WHERE Id = {estimateId}");

        using var response = await client.GetAsync(Url(token));

        var view = await ReadAsync(response, HttpStatusCode.OK);
        Assert.Equal(("Sales tax", 8.875m, 7.99m, 90m, 97.99m), (
            view.GetProperty("taxName").GetString(),
            view.GetProperty("taxRate").GetDecimal(),
            view.GetProperty("tax").GetDecimal(),
            view.GetProperty("subtotal").GetDecimal(),
            view.GetProperty("total").GetDecimal()));
    }

    [Fact]
    public async Task A_failure_under_api_public_is_a_500_that_still_carries_the_three_headers()
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();

        using var response = await client.GetAsync(Url(EstimateTokenLike()));

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        AssertHeaders(response);
    }

    [Fact]
    public async Task Unknown_wrong_case_and_badly_shaped_tokens_give_the_same_404_body_on_both_routes()
    {
        using var factory = await FactoryAsync();
        using var client = factory.CreateClient();
        var (_, token, _) = await MakeLinkAsync(client);
        var swapped = new string([.. token.Select(character => char.IsAsciiLetterLower(character) ? char.ToUpperInvariant(character) : char.ToLowerInvariant(character))]);
        var bodies = new List<string>();

        foreach (var candidate in new[] { "AbCdEfGhIjKlMnOpQrSt-_", swapped, "short", new string('a', 23) })
        {
            foreach (var path in new[] { Url(candidate), $"{Url(candidate)}/version" })
            {
                using var response = await client.GetAsync(path);
                Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
                AssertHeaders(response);
                var body = await response.Content.ReadAsStringAsync();
                Assert.Equal(ErrorCodes.EstimateLinkExpired, JsonDocument.Parse(body).RootElement.GetProperty("code").GetString());
                bodies.Add(body);
            }
        }

        Assert.Single(bodies.Distinct(StringComparer.Ordinal));
    }

    [Fact]
    public async Task A_Draft_link_is_404_from_its_expiry_and_a_Job_back_to_Active_is_404_until_Generate()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await FactoryAsync(clock);
        using var client = factory.CreateClient();
        var (_, token, estimateId) = await MakeLinkAsync(client);
        await ExecuteAsync(factory, $"UPDATE Estimates SET LinkExpiresAt = {clock.GetUtcNow()} WHERE Id = {estimateId}");

        using var expired = await client.GetAsync(Url(token));
        using var expiredVersion = await client.GetAsync($"{Url(token)}/version");

        Assert.Equal(ErrorCodes.EstimateLinkExpired, (await ReadAsync(expired, HttpStatusCode.NotFound)).GetProperty("code").GetString());
        Assert.Equal(HttpStatusCode.NotFound, expiredVersion.StatusCode);
        await ExecuteAsync(factory, $"UPDATE Estimates SET LinkExpiresAt = NULL WHERE Id = {estimateId}");
        using var noTime = await client.GetAsync(Url(token));
        Assert.Equal(HttpStatusCode.NotFound, noTime.StatusCode);
    }

    [Fact]
    public async Task A_Canceled_Estimate_is_410_with_no_data_whatever_the_expiry_and_an_answered_one_is_shown_long_after_it()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await FactoryAsync(clock);
        using var client = factory.CreateClient();
        var (_, token, estimateId) = await MakeLinkAsync(client);
        await ExecuteAsync(factory, $"UPDATE Estimates SET Status = 'Canceled', LinkExpiresAt = DATEADD(day, -30, SYSDATETIMEOFFSET()) WHERE Id = {estimateId}");

        using var canceled = await client.GetAsync(Url(token));
        using var canceledVersion = await client.GetAsync($"{Url(token)}/version");

        var problem = await ReadAsync(canceled, HttpStatusCode.Gone);
        Assert.Equal(ErrorCodes.EstimateCanceled, problem.GetProperty("code").GetString());
        Assert.DoesNotContain("E-0001", problem.ToString(), StringComparison.Ordinal);
        Assert.Equal(HttpStatusCode.Gone, canceledVersion.StatusCode);

        foreach (var status in new[] { "Approved", "NotApproved" })
        {
            await ExecuteAsync(factory, $"UPDATE Estimates SET Status = {status}, LinkExpiresAt = DATEADD(day, -30, SYSDATETIMEOFFSET()) WHERE Id = {estimateId}");
            using var answered = await client.GetAsync(Url(token));
            using var answeredVersion = await client.GetAsync($"{Url(token)}/version");
            await ReadAsync(answered, HttpStatusCode.OK);
            await ReadAsync(answeredVersion, HttpStatusCode.OK);
        }
    }

    [Fact]
    public async Task A_rename_of_the_Job_shows_at_once_and_does_not_change_the_version()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (jobId, token, _) = await MakeLinkAsync(client);
        await ExecuteAsync(factory, $"UPDATE Jobs SET Description = 'Renamed job' WHERE Id = {jobId}");

        using var response = await client.GetAsync(Url(token));

        var view = await ReadAsync(response, HttpStatusCode.OK);
        Assert.Equal(("Renamed job", 0), (view.GetProperty("jobTitle").GetString(), view.GetProperty("version").GetInt32()));
    }

    [Fact]
    public async Task The_61st_request_in_a_minute_from_one_IP_is_429_with_the_three_headers_on_both_routes_and_other_routes_are_not_counted()
    {
        using var factory = await FactoryAsync(settings: new Dictionary<string, string?> { ["RateLimiting:PublicEstimate:PermitLimit"] = "3" });
        using var client = factory.CreateClient();
        var token = EstimateTokenLike();

        for (var i = 0; i < 3; i++)
        {
            using var response = await client.GetAsync(i % 2 == 0 ? Url(token) : $"{Url(token)}/version");
            Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        }

        using var limited = await client.GetAsync(Url(token));
        Assert.Equal(HttpStatusCode.TooManyRequests, limited.StatusCode);
        AssertHeaders(limited);
        using var limitedVersion = await client.GetAsync($"{Url(token)}/version");
        Assert.Equal(HttpStatusCode.TooManyRequests, limitedVersion.StatusCode);
        using var other = await client.GetAsync("/api/status");
        Assert.NotEqual(HttpStatusCode.TooManyRequests, other.StatusCode);
    }

    [Fact]
    public async Task Every_answer_under_api_public_carries_the_three_headers_also_for_200()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (_, token, _) = await MakeLinkAsync(client);

        using var response = await client.GetAsync(Url(token));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        AssertHeaders(response);
    }

    private static string[] Names(JsonElement element) => [.. element.EnumerateObject().Select(property => property.Name).Order(StringComparer.Ordinal)];

    private static string Url(string token) => $"/api/public/estimates/{token}";

    private static string EstimateTokenLike() => "AbCdEfGhIjKlMnOpQrSt-_";

    private static void AssertHeaders(HttpResponseMessage response)
    {
        Assert.True(response.Headers.CacheControl?.NoStore);
        Assert.Equal("noindex", Assert.Single(response.Headers.GetValues("X-Robots-Tag")));
        Assert.Equal("no-referrer", Assert.Single(response.Headers.GetValues("Referrer-Policy")));
    }

    private static async Task<JsonElement> ReadAsync(HttpResponseMessage response, HttpStatusCode expected)
    {
        Assert.Equal(expected, response.StatusCode);
        AssertHeaders(response);
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return json.RootElement.Clone();
    }

    private static async Task<ApiFactory> FactoryAsync(TimeProvider? clock = null, IReadOnlyDictionary<string, string?>? settings = null) => new(
        connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(),
        settings: settings,
        configureServices: services =>
        {
            if (clock is not null)
            {
                services.AddSingleton(clock);
            }
        });

    private static async Task ExecuteAsync(ApiFactory factory, FormattableString sql)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.ExecuteSqlAsync(sql);
    }

    /// <summary>Signs a Provider up, makes a Customer, a Job and an Estimate and generates its link; returns the Job id, the token and the Estimate id.</summary>
    private static async Task<(Guid JobId, string Token, Guid EstimateId)> MakeLinkAsync(HttpClient client)
    {
        var linked = await LinkAsync(client);
        return (linked.JobId, linked.Token, linked.EstimateId);
    }

    /// <summary>As <see cref="MakeLinkAsync"/>, for a Provider in <paramref name="timeZoneId"/>, also with the Provider's access token (Design Note 4.8-T1).</summary>
    private static async Task<Linked> LinkAsync(HttpClient client, string timeZoneId = TimeZoneId)
    {
        using var signUp = await client.PostAsJsonAsync("/api/auth/sign-up", new { email = $"public.{Guid.NewGuid():N}@example.com", password = Password, timeZoneId });
        Assert.Equal(HttpStatusCode.Created, signUp.StatusCode);
        var accessToken = (await ReadJsonAsync(signUp)).GetProperty("accessToken").GetString()!;

        var customer = await SendAsync(client, accessToken, HttpMethod.Post, "/api/customers", new { name = "Linda", email = "l@example.com" });
        var tomorrow = DateTime.UtcNow.AddDays(2).ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture);
        var job = await SendAsync(client, accessToken, HttpMethod.Post, "/api/jobs", new
        {
            customerId = customer.GetProperty("id").GetGuid(),
            description = "Fix kitchen sink",
            visits = new[] { new { date = tomorrow, startTime = "09:00:00", endTime = "10:00:00", purpose = "Inspect the leak" } },
        });
        var jobId = job.GetProperty("id").GetGuid();
        var estimate = await SendAsync(client, accessToken, HttpMethod.Post, $"/api/jobs/{jobId}/estimates", new
        {
            items = new[] { new { name = "Valve", unitPrice = 45m, type = "Material", taxable = false, quantity = 2 } },
        });
        var estimateId = estimate.GetProperty("id").GetGuid();
        var link = await SendAsync(client, accessToken, HttpMethod.Post, $"/api/estimates/{estimateId}/link");
        var token = link.GetProperty("link").GetString()!.Split("/e/")[1];
        return new Linked(jobId, token, estimateId, accessToken);
    }

    private static async Task<JsonElement> SendAsync(HttpClient client, string accessToken, HttpMethod method, string path, object? body = null)
    {
        using var request = new HttpRequestMessage(method, path) { Content = body is null ? null : JsonContent.Create(body) };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        using var response = await client.SendAsync(request);
        Assert.True(response.IsSuccessStatusCode, $"{method} {path} gave {(int)response.StatusCode}.");
        return await ReadJsonAsync(response);
    }

    private static async Task<JsonElement> ReadJsonAsync(HttpResponseMessage response)
    {
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return json.RootElement.Clone();
    }
}