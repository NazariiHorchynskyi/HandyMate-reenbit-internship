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
/// <c>GET /api/visits?date=</c> (Story 3.3, Design Note 3.3-T4, decisions A1, C2 and F1): the Provider's Visits dated the
/// day before, that day and the next day, on every Job, with the isolation between Providers. The database tests run on
/// the test SQL Server container (<see cref="SqlServerTestDatabase"/>).
/// </summary>
public sealed class VisitsControllerTests
{
    private const string SignUpUrl = "/api/auth/sign-up";
    private const string CustomersUrl = "/api/customers";
    private const string JobsUrl = "/api/jobs";
    private const string VisitsUrl = "/api/visits";
    private const string Password = "Password1";
    private const string TimeZoneId = "America/Chicago";

    [Fact]
    public async Task Returns_the_Visits_of_the_day_before_that_day_and_the_next_day_on_every_Job_sorted_with_five_fields_and_no_store()
    {
        // The real time, held still: a Visit cannot be dated before today, so the picked day is 2 days ahead and the day
        // 2 days before it is today.
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var first = await CreateJobWithVisitsAsync(
            client,
            provider,
            Visit(DayIn(clock, 0), "09:00:00", "10:00:00", "Two days before"),
            Visit(DayIn(clock, 1), "22:00:00", "01:00:00", "The day before, past midnight"),
            Visit(DayIn(clock, 2), "10:00:00", "12:00:00", "That day"),
            Visit(DayIn(clock, 3), "08:00:00", "09:00:00", "The next day"),
            Visit(DayIn(clock, 4), "09:00:00", "10:00:00", "Two days after"));
        var second = await CreateJobWithVisitsAsync(
            client,
            provider,
            Visit(DayIn(clock, 2), "08:00:00", "09:00:00", "That day, earlier, another Job"));

        using var response = await SendAsync(client, provider, $"{VisitsUrl}?date={DayIn(clock, 2)}");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        var visits = (await ReadJsonAsync(response)).EnumerateArray().ToArray();
        Assert.All(visits, visit => Assert.Equal(["date", "endTime", "jobId", "startTime", "visitId"], PropertyNames(visit)));
        Assert.Equal(
            [
                (VisitIdOf(first, "The day before, past midnight"), JobIdOf(first), DayIn(clock, 1), "22:00:00", "01:00:00"),
                (VisitIdOf(second, "That day, earlier, another Job"), JobIdOf(second), DayIn(clock, 2), "08:00:00", "09:00:00"),
                (VisitIdOf(first, "That day"), JobIdOf(first), DayIn(clock, 2), "10:00:00", "12:00:00"),
                (VisitIdOf(first, "The next day"), JobIdOf(first), DayIn(clock, 3), "08:00:00", "09:00:00"),
            ],
            visits.Select(visit => (
                visit.GetProperty("visitId").GetGuid(),
                visit.GetProperty("jobId").GetGuid(),
                visit.GetProperty("date").GetString()!,
                visit.GetProperty("startTime").GetString()!,
                visit.GetProperty("endTime").GetString()!)));
    }

    [Fact]
    public async Task Another_Provider_gets_an_empty_list_and_never_sees_the_first_Providers_Visits()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var providerA = await SignUpAsync(client);
        var providerB = await SignUpAsync(client);
        await CreateJobWithVisitsAsync(client, providerA, Visit(DayIn(clock, 2), "10:00:00", "12:00:00", "That day"));

        using var asB = await SendAsync(client, providerB, $"{VisitsUrl}?date={DayIn(clock, 2)}");
        Assert.Equal(HttpStatusCode.OK, asB.StatusCode);
        Assert.True(asB.Headers.CacheControl?.NoStore);
        Assert.Equal(0, (await ReadJsonAsync(asB)).GetArrayLength());

        using var asA = await SendAsync(client, providerA, $"{VisitsUrl}?date={DayIn(clock, 2)}");
        Assert.Equal(1, (await ReadJsonAsync(asA)).GetArrayLength());
    }

    [Theory]
    [InlineData("")]
    [InlineData("?date=")]
    [InlineData("?date=tomorrow")]
    [InlineData("?date=2026-13-01")]
    public async Task A_missing_or_malformed_date_returns_validation_failed(string query)
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using var response = await SendAsync(client, provider, VisitsUrl + query);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(ApiProblems.ContentType, response.Content.Headers.ContentType?.MediaType);
        var problem = await ReadJsonAsync(response);
        Assert.Equal(ErrorCodes.ValidationFailed, problem.GetProperty("code").GetString());
    }

    // The handler stops the range at the first and the last day there is, and the read still answers.
    [Theory]
    [InlineData("0001-01-01")]
    [InlineData("9999-12-31")]
    public async Task The_first_and_the_last_possible_day_return_an_empty_list(string date)
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using var response = await SendAsync(client, provider, $"{VisitsUrl}?date={date}");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(0, (await ReadJsonAsync(response)).GetArrayLength());
    }

    // The fallback authorization policy answers before any action runs.
    [Fact]
    public async Task No_token_returns_401()
    {
        using var factory = new ApiFactory();
        using var client = factory.CreateClient();

        using var response = await client.GetAsync(new Uri($"{VisitsUrl}?date=2026-11-27", UriKind.Relative));

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        var problem = await ReadJsonAsync(response);
        Assert.Equal(ErrorCodes.Unauthorized, problem.GetProperty("code").GetString());
    }

    private static object Visit(string date, string startTime, string endTime, string purpose) =>
        new { date, startTime, endTime, purpose };

    /// <summary>The day <paramref name="clock"/> shows in <see cref="TimeZoneId"/>, moved by <paramref name="days"/>, as the API writes a date.</summary>
    private static string DayIn(TimeProvider clock, int days) =>
        DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(clock.GetUtcNow(), TimeZoneInfo.FindSystemTimeZoneById(TimeZoneId)).DateTime)
            .AddDays(days)
            .ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private static string[] PropertyNames(JsonElement element) =>
        [.. element.EnumerateObject().Select(property => property.Name).Order(StringComparer.Ordinal)];

    private static Guid JobIdOf(JsonElement job) => job.GetProperty("id").GetGuid();

    private static Guid VisitIdOf(JsonElement job, string purpose) =>
        job.GetProperty("visits").EnumerateArray()
            .Single(visit => visit.GetProperty("purpose").GetString() == purpose)
            .GetProperty("id")
            .GetGuid();

    /// <summary>Makes a Customer and a Job of the Provider with these Visits, and returns the created Job as the API answered.</summary>
    private static async Task<JsonElement> CreateJobWithVisitsAsync(HttpClient client, SignedUpProvider provider, params object[] visits)
    {
        using var customer = await SendAsync(client, provider, CustomersUrl, new { name = "Test Customer", email = "customer@example.com" });
        Assert.Equal(HttpStatusCode.Created, customer.StatusCode);
        var customerId = (await ReadJsonAsync(customer)).GetProperty("id").GetGuid();

        using var created = await SendAsync(client, provider, JobsUrl, new { customerId, description = "Fix kitchen sink", visits });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        return await ReadJsonAsync(created);
    }

    /// <summary>A GET of <paramref name="path"/>, or a POST of <paramref name="body"/> to it, as the Provider.</summary>
    private static async Task<HttpResponseMessage> SendAsync(HttpClient client, SignedUpProvider provider, string path, object? body = null)
    {
        using var request = new HttpRequestMessage(body is null ? HttpMethod.Get : HttpMethod.Post, path)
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

    private static async Task<ApiFactory> DatabaseFactoryAsync(TimeProvider? clock = null) => new(
        connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(),
        configureServices: services =>
        {
            if (clock is not null)
            {
                services.AddSingleton(clock);
            }
        });

    /// <summary>Signs a new Provider up through the API in <see cref="TimeZoneId"/>; the Provider id is read from its access token.</summary>
    private static async Task<SignedUpProvider> SignUpAsync(HttpClient client)
    {
        var email = $"visits.{Guid.NewGuid():N}@example.com";
        using var response = await client.PostAsJsonAsync(SignUpUrl, new { email, password = Password, timeZoneId = TimeZoneId });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        var tokens = (await response.Content.ReadFromJsonAsync<Tokens>())!;
        var providerId = Guid.Parse(new JsonWebToken(tokens.AccessToken).GetClaim(JwtTokenService.ProviderIdClaim).Value);
        return new SignedUpProvider(providerId, tokens.AccessToken);
    }

    private sealed record SignedUpProvider(Guid Id, string AccessToken);

    private sealed record Tokens(string AccessToken, string RefreshToken);
}