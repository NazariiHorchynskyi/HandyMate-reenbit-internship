using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.JsonWebTokens;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Application.Auth;
using ServiceProvider.Infrastructure.Auth;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// <c>GET /api/providers/{id}</c> and data isolation between Providers (1.3-T5, NFR8). The database tests run on the
/// test SQL Server container (<see cref="SqlServerTestDatabase"/>).
/// </summary>
public sealed class ProvidersControllerTests
{
    private const string SignUpUrl = "/api/auth/sign-up";
    private const string SignInUrl = "/api/auth/sign-in";
    private const string RefreshUrl = "/api/auth/refresh";
    private const string Password = "Password1";

    [Fact]
    public async Task Provider_cannot_read_another_Providers_profile_and_gets_the_same_404_as_for_a_missing_id()
    {
        // Story 1.3: "an automated test proves one Provider cannot read another Provider's Company profile".
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var providerA = await SignUpAsync(client, "America/Chicago");
        var providerB = await SignUpAsync(client, "Europe/Kyiv");

        using var foreign = await GetProviderAsync(client, providerA.AccessToken, providerB.Id);
        using var missing = await GetProviderAsync(client, providerA.AccessToken, Guid.NewGuid());

        var foreignBody = await AssertNotFoundProblemAsync(foreign);
        var missingBody = await AssertNotFoundProblemAsync(missing);
        // Indistinguishable: the API never confirms that B's id exists.
        Assert.Equal(missingBody, foreignBody);
        Assert.Equal(missing.Headers.CacheControl?.ToString(), foreign.Headers.CacheControl?.ToString());
    }

    [Fact]
    public async Task Each_Provider_reads_its_own_profile()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var providerA = await SignUpAsync(client, "America/Chicago");
        var providerB = await SignUpAsync(client, "Europe/Kyiv");

        // Both in one API process: the filter uses the Provider of each request, not of the first one.
        await AssertOwnProfileAsync(client, providerA, "America/Chicago");
        await AssertOwnProfileAsync(client, providerB, "Europe/Kyiv");
    }

    [Fact]
    public async Task Sign_in_and_refresh_still_find_the_Provider_and_their_tokens_read_its_profile()
    {
        // Sign-in and refresh run with no current Provider; AccountService finds the Provider through the named opt-out.
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var email = $"providers.{Guid.NewGuid():N}@example.com";
        using (var signUp = await client.PostAsJsonAsync(SignUpUrl, new { email, password = Password, timeZoneId = "America/Denver" }))
        {
            Assert.Equal(HttpStatusCode.Created, signUp.StatusCode);
        }

        using var signIn = await client.PostAsJsonAsync(SignInUrl, new { email, password = Password });
        Assert.Equal(HttpStatusCode.OK, signIn.StatusCode);
        var signedIn = await ReadTokensAsync(signIn);
        using var refresh = await client.PostAsJsonAsync(RefreshUrl, new { refreshToken = signedIn.RefreshToken });
        Assert.Equal(HttpStatusCode.OK, refresh.StatusCode);
        var refreshed = await ReadTokensAsync(refresh);

        var providerId = ReadProviderId(signedIn.AccessToken);
        Assert.Equal(providerId, ReadProviderId(refreshed.AccessToken));
        await AssertOwnProfileAsync(client, new SignedUpProvider(providerId, signedIn.AccessToken), "America/Denver");
        await AssertOwnProfileAsync(client, new SignedUpProvider(providerId, refreshed.AccessToken), "America/Denver");
    }

    [Fact]
    public async Task Id_that_is_not_a_guid_matches_no_route_and_returns_an_empty_404()
    {
        using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var token = factory.Services.GetRequiredService<ITokenService>().IssueAccessToken(Guid.NewGuid(), Guid.NewGuid()).Token;
        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/providers/abc");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);

        using var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Empty(await response.Content.ReadAsByteArrayAsync());
    }

    [Fact]
    public async Task No_token_returns_401()
    {
        using var factory = new ApiFactory();
        using var client = factory.CreateClient();

        using var response = await client.GetAsync($"/api/providers/{Guid.NewGuid()}");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(ErrorCodes.Unauthorized, problem.RootElement.GetProperty("code").GetString());
    }

    private static async Task<ApiFactory> DatabaseFactoryAsync() =>
        new(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync());

    /// <summary>Signs a new Provider up through the API; the Provider id is read from its access token.</summary>
    private static async Task<SignedUpProvider> SignUpAsync(HttpClient client, string timeZoneId)
    {
        var email = $"providers.{Guid.NewGuid():N}@example.com";
        using var response = await client.PostAsJsonAsync(SignUpUrl, new { email, password = Password, timeZoneId });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        var tokens = await ReadTokensAsync(response);
        return new SignedUpProvider(ReadProviderId(tokens.AccessToken), tokens.AccessToken);
    }

    private static async Task<Tokens> ReadTokensAsync(HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<Tokens>())!;

    private static Guid ReadProviderId(string accessToken) =>
        Guid.Parse(new JsonWebToken(accessToken).GetClaim(JwtTokenService.ProviderIdClaim).Value);

    private static async Task<HttpResponseMessage> GetProviderAsync(HttpClient client, string accessToken, Guid providerId)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, $"/api/providers/{providerId}");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        return await client.SendAsync(request);
    }

    private static async Task AssertOwnProfileAsync(HttpClient client, SignedUpProvider provider, string expectedTimeZoneId)
    {
        using var response = await GetProviderAsync(client, provider.AccessToken, provider.Id);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var body = json.RootElement;
        Assert.Equal(
            ["id", "timeZoneId", "trialStartedAt"],
            body.EnumerateObject().Select(property => property.Name).Order(StringComparer.Ordinal));
        Assert.Equal(provider.Id, body.GetProperty("id").GetGuid());
        Assert.Equal(expectedTimeZoneId, body.GetProperty("timeZoneId").GetString());
        var trialStartedAt = body.GetProperty("trialStartedAt").GetDateTimeOffset();
        Assert.Equal(TimeSpan.Zero, trialStartedAt.Offset);
        Assert.True((DateTimeOffset.UtcNow - trialStartedAt).Duration() < TimeSpan.FromMinutes(5));
    }

    private static async Task<string> AssertNotFoundProblemAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal(ApiProblems.ContentType, response.Content.Headers.ContentType?.MediaType);
        Assert.True(response.Headers.CacheControl?.NoStore);

        var body = await response.Content.ReadAsStringAsync();
        using var problem = JsonDocument.Parse(body);
        Assert.Equal(ErrorCodes.NotFound, problem.RootElement.GetProperty("code").GetString());
        Assert.Equal(404, problem.RootElement.GetProperty("status").GetInt32());
        return body;
    }

    private sealed record SignedUpProvider(Guid Id, string AccessToken);

    private sealed record Tokens(string AccessToken, string RefreshToken);
}