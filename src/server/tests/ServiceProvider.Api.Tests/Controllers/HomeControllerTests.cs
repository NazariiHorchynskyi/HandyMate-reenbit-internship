using System.Globalization;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.JsonWebTokens;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Infrastructure.Auth;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// <c>GET /api/home</c> (Story 3.8, Design Note 3.8-T1): the Provider's local date, the business name, whether any Job
/// exists and the upcoming Visits, with the isolation between Providers. The Jobs are made through <c>POST /api/jobs</c>,
/// so their Visits are in the future; the time rules are checked by the reader tests. The database tests run on the test
/// SQL Server container (<see cref="SqlServerTestDatabase"/>).
/// </summary>
public sealed class HomeControllerTests
{
    private const string SignUpUrl = "/api/auth/sign-up";
    private const string CustomersUrl = "/api/customers";
    private const string JobsUrl = "/api/jobs";
    private const string HomeUrl = "/api/home";
    private const string Password = "Password1";
    private const string TimeZoneId = "America/Chicago";

    private static readonly string[] VisitPropertyNames =
        ["address", "customerName", "date", "endTime", "jobDescription", "jobId", "purpose", "startTime", "visitId"];

    [Fact]
    public async Task Home_for_a_new_Provider_returns_200_no_store_today_in_the_Providers_time_zone_and_nothing_else()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using var response = await SendAsync(client, provider, HttpMethod.Get, HomeUrl);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        var home = await ReadJsonAsync(response);
        Assert.Equal(["businessName", "hasJobs", "today", "visits"], PropertyNames(home));
        Assert.Equal(TodayIn(clock), home.GetProperty("today").GetString());
        Assert.Equal(JsonValueKind.Null, home.GetProperty("businessName").ValueKind);
        Assert.False(home.GetProperty("hasJobs").GetBoolean());
        Assert.Empty(home.GetProperty("visits").EnumerateArray());
    }

    [Fact]
    public async Task Home_returns_the_Visit_with_the_Job_and_the_Customer()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var customerId = await CreateCustomerAsync(client, provider, "Mary-Jane O'Brien");
        var job = await CreateJobAsync(
            client,
            provider,
            new
            {
                customerId,
                address = "12 Main St, Apt #4",
                description = "Fix kitchen sink",
                visits = new[] { Visit(Day(1, clock), "22:00:00", "01:00:00", "Replace the valve") },
            });

        using var response = await SendAsync(client, provider, HttpMethod.Get, HomeUrl);

        var home = await ReadOkAsync(response);
        Assert.True(home.GetProperty("hasJobs").GetBoolean());
        var visit = Assert.Single(home.GetProperty("visits").EnumerateArray());
        Assert.Equal(VisitPropertyNames, PropertyNames(visit));
        Assert.Equal(job.GetProperty("visits")[0].GetProperty("id").GetGuid(), visit.GetProperty("visitId").GetGuid());
        Assert.Equal(job.GetProperty("id").GetGuid(), visit.GetProperty("jobId").GetGuid());
        Assert.Equal(Day(1, clock), visit.GetProperty("date").GetString());
        Assert.Equal("22:00:00", visit.GetProperty("startTime").GetString());
        Assert.Equal("01:00:00", visit.GetProperty("endTime").GetString());
        Assert.Equal("Replace the valve", visit.GetProperty("purpose").GetString());
        Assert.Equal("Mary-Jane O'Brien", visit.GetProperty("customerName").GetString());
        Assert.Equal("12 Main St, Apt #4", visit.GetProperty("address").GetString());
        Assert.Equal("Fix kitchen sink", visit.GetProperty("jobDescription").GetString());
    }

    [Fact]
    public async Task Home_returns_a_null_address_when_the_Job_has_none()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var customerId = await CreateCustomerAsync(client, provider, "Linda");
        await CreateJobAsync(
            client,
            provider,
            new { customerId, description = "Fix kitchen sink", visits = new[] { Visit(Day(1, clock), "08:00:00", "09:00:00", "Inspect the leak") } });

        using var response = await SendAsync(client, provider, HttpMethod.Get, HomeUrl);

        var visit = Assert.Single((await ReadOkAsync(response)).GetProperty("visits").EnumerateArray());
        Assert.Equal(JsonValueKind.Null, visit.GetProperty("address").ValueKind);
    }

    [Fact]
    public async Task Home_returns_the_business_name_from_the_profile()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        using (var onboarding = await SendAsync(
            client,
            provider,
            HttpMethod.Post,
            $"/api/providers/{provider.Id}/onboarding",
            new { businessName = "Green Lawn Care", phone = "555-234-5678" }))
        {
            Assert.True(onboarding.IsSuccessStatusCode);
        }

        using var response = await SendAsync(client, provider, HttpMethod.Get, HomeUrl);

        Assert.Equal("Green Lawn Care", (await ReadOkAsync(response)).GetProperty("businessName").GetString());
    }

    [Fact]
    public async Task Home_returns_only_the_signed_in_Providers_own_Visits()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var providerA = await SignUpAsync(client);
        var providerB = await SignUpAsync(client);
        var customerA = await CreateCustomerAsync(client, providerA, "Customer of A");
        await CreateJobAsync(
            client,
            providerA,
            new { customerId = customerA, description = "Job of A", visits = new[] { Visit(Day(1, clock), "08:00:00", "09:00:00", "Visit of A") } });

        using (var emptyB = await SendAsync(client, providerB, HttpMethod.Get, HomeUrl))
        {
            var home = await ReadOkAsync(emptyB);
            Assert.False(home.GetProperty("hasJobs").GetBoolean());
            Assert.Empty(home.GetProperty("visits").EnumerateArray());
        }

        var customerB = await CreateCustomerAsync(client, providerB, "Customer of B");
        await CreateJobAsync(
            client,
            providerB,
            new { customerId = customerB, description = "Job of B", visits = new[] { Visit(Day(1, clock), "10:00:00", "11:00:00", "Visit of B") } });

        using var listB = await SendAsync(client, providerB, HttpMethod.Get, HomeUrl);
        var visit = Assert.Single((await ReadOkAsync(listB)).GetProperty("visits").EnumerateArray());
        Assert.Equal("Visit of B", visit.GetProperty("purpose").GetString());
    }

    [Fact]
    public async Task Home_without_a_token_returns_401()
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();

        using var response = await client.GetAsync(new Uri(HomeUrl, UriKind.Relative));

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(ErrorCodes.Unauthorized, problem.RootElement.GetProperty("code").GetString());
    }

    private static object Visit(string date, string startTime, string endTime, string purpose) =>
        new { date, startTime, endTime, purpose };

    /// <summary>The day <paramref name="clock"/> shows in <see cref="TimeZoneId"/>, as the API writes a date.</summary>
    private static string TodayIn(TimeProvider clock) =>
        TimeZoneInfo.ConvertTime(clock.GetUtcNow(), TimeZoneInfo.FindSystemTimeZoneById(TimeZoneId))
            .ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private static string Day(int offset, TimeProvider clock) =>
        DateOnly.ParseExact(TodayIn(clock), "yyyy-MM-dd", CultureInfo.InvariantCulture)
            .AddDays(offset)
            .ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private static string[] PropertyNames(JsonElement element) =>
        [.. element.EnumerateObject().Select(property => property.Name).Order(StringComparer.Ordinal)];

    private static async Task<Guid> CreateCustomerAsync(HttpClient client, SignedUpProvider provider, string name)
    {
        using var created = await SendAsync(client, provider, HttpMethod.Post, CustomersUrl, new { name, email = "c@example.com" });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        return (await ReadJsonAsync(created)).GetProperty("id").GetGuid();
    }

    private static async Task<JsonElement> CreateJobAsync(HttpClient client, SignedUpProvider provider, object job)
    {
        using var created = await SendAsync(client, provider, HttpMethod.Post, JobsUrl, job);
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        return await ReadJsonAsync(created);
    }

    private static async Task<HttpResponseMessage> SendAsync(
        HttpClient client,
        SignedUpProvider provider,
        HttpMethod method,
        string path,
        object? body = null)
    {
        using var request = new HttpRequestMessage(method, path)
        {
            Content = body is null ? null : JsonContent.Create(body),
        };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", provider.AccessToken);
        return await client.SendAsync(request);
    }

    private static async Task<JsonElement> ReadJsonAsync(HttpResponseMessage response)
    {
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return json.RootElement.Clone();
    }

    /// <summary>Checks a 200 answer with <c>no-store</c> and returns its body.</summary>
    private static async Task<JsonElement> ReadOkAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        return await ReadJsonAsync(response);
    }

    private static async Task<ApiFactory> DatabaseFactoryAsync(TimeProvider clock) => new(
        connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(),
        configureServices: services => services.AddSingleton(clock));

    /// <summary>Signs a new Provider up through the API in <see cref="TimeZoneId"/>; the Provider id is read from its access token.</summary>
    private static async Task<SignedUpProvider> SignUpAsync(HttpClient client)
    {
        var email = $"home.{Guid.NewGuid():N}@example.com";
        using var response = await client.PostAsJsonAsync(SignUpUrl, new { email, password = Password, timeZoneId = TimeZoneId });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        var tokens = (await response.Content.ReadFromJsonAsync<Tokens>())!;
        var providerId = Guid.Parse(new JsonWebToken(tokens.AccessToken).GetClaim(JwtTokenService.ProviderIdClaim).Value);
        return new SignedUpProvider(providerId, tokens.AccessToken);
    }

    private sealed record SignedUpProvider(Guid Id, string AccessToken);

    private sealed record Tokens(string AccessToken, string RefreshToken);
}