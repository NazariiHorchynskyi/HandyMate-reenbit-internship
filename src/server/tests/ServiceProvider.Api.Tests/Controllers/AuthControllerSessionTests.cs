using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary><c>POST /api/auth/sign-in</c> and <c>POST /api/auth/refresh</c> (1.3-T2), <c>POST /api/auth/sign-out</c> (1.3-T6).</summary>
public sealed class AuthControllerSessionTests
{
    private const string SignUpUrl = "/api/auth/sign-up";
    private const string SignInUrl = "/api/auth/sign-in";
    private const string RefreshUrl = "/api/auth/refresh";
    private const string SignOutUrl = "/api/auth/sign-out";
    private const string Password = "Password1";

    [Theory]
    [InlineData(null, null)]
    [InlineData("", Password)]
    [InlineData("provider@example.com", "")]
    public async Task Sign_in_with_missing_input_returns_invalid_credentials_without_a_database(string? email, string? password)
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();

        using var response = await client.PostAsJsonAsync(SignInUrl, new { email, password });

        await AssertProblemAsync(response, ErrorCodes.InvalidCredentials);
    }

    [Fact]
    public async Task Sign_in_over_the_limit_returns_429()
    {
        using var factory = new ApiFactory(settings: new Dictionary<string, string?>
        {
            ["RateLimiting:SignIn:PermitLimit"] = "2",
        });
        using var client = factory.CreateClient();

        for (var attempt = 0; attempt < 2; attempt++)
        {
            using var allowed = await client.PostAsJsonAsync(SignInUrl, new { email = "", password = "" });
            Assert.Equal(HttpStatusCode.Unauthorized, allowed.StatusCode);
        }

        using var response = await client.PostAsJsonAsync(SignInUrl, new { email = "", password = "" });

        Assert.Equal(HttpStatusCode.TooManyRequests, response.StatusCode);
        Assert.NotNull(response.Headers.RetryAfter?.Delta);
    }

    [Fact]
    public async Task Sign_in_and_sign_up_limits_are_counted_separately()
    {
        using var factory = new ApiFactory(settings: new Dictionary<string, string?>
        {
            ["RateLimiting:SignIn:PermitLimit"] = "1",
            ["RateLimiting:SignUp:PermitLimit"] = "1",
        });
        using var client = factory.CreateClient();

        using var signIn = await client.PostAsJsonAsync(SignInUrl, new { email = "", password = "" });
        using var signUp = await client.PostAsJsonAsync(SignUpUrl, new { email = "not-an-email", password = "" });

        Assert.Equal(HttpStatusCode.Unauthorized, signIn.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, signUp.StatusCode);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    public async Task Refresh_with_missing_token_returns_refresh_token_invalid_without_a_database(string? refreshToken)
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();

        using var response = await client.PostAsJsonAsync(RefreshUrl, new { refreshToken });

        await AssertProblemAsync(response, ErrorCodes.RefreshTokenInvalid);
    }

    [Fact]
    public async Task Sign_in_with_the_right_password_returns_a_session_that_is_not_cached()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var email = await SignUpAsync(client);

        using var response = await client.PostAsJsonAsync(SignInUrl, new { email = email.ToUpperInvariant(), password = Password });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        var session = await ReadSessionAsync(response);
        Assert.False(string.IsNullOrEmpty(session.AccessToken));
        Assert.Equal(43, session.RefreshToken.Length);
    }

    [Fact]
    public async Task Wrong_password_returns_401_invalid_credentials()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var email = await SignUpAsync(client);

        using var wrongPassword = await client.PostAsJsonAsync(SignInUrl, new { email, password = "Password2" });

        await AssertProblemAsync(wrongPassword, ErrorCodes.InvalidCredentials);
    }

    [Fact]
    public async Task Unknown_email_returns_400_account_not_found()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();

        using var unknownEmail = await client.PostAsJsonAsync(
            SignInUrl, new { email = $"unknown.{Guid.NewGuid():N}@example.com", password = Password });

        // Client decision 2026-11-12 (Design Note 1.4-T5): the screen offers to create an account.
        await AssertProblemAsync(unknownEmail, ErrorCodes.AccountNotFound, HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Refresh_returns_a_new_pair_and_the_old_token_stops_working()
    {
        var clock = new MutableTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var first = await SignInAsync(client, await SignUpAsync(client));

        using var refreshed = await client.PostAsJsonAsync(RefreshUrl, new { refreshToken = first.RefreshToken });

        Assert.Equal(HttpStatusCode.OK, refreshed.StatusCode);
        Assert.True(refreshed.Headers.CacheControl?.NoStore);
        var second = await ReadSessionAsync(refreshed);
        Assert.NotEqual(first.RefreshToken, second.RefreshToken);
        Assert.NotEqual(first.AccessToken, second.AccessToken);

        // Within the grace period: rejected, but the new token keeps working.
        using var reused = await client.PostAsJsonAsync(RefreshUrl, new { refreshToken = first.RefreshToken });
        await AssertProblemAsync(reused, ErrorCodes.RefreshTokenInvalid);
        using var next = await client.PostAsJsonAsync(RefreshUrl, new { refreshToken = second.RefreshToken });
        Assert.Equal(HttpStatusCode.OK, next.StatusCode);
    }

    [Fact]
    public async Task Reuse_after_the_grace_period_revokes_the_newer_tokens_too()
    {
        var clock = new MutableTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var first = await SignInAsync(client, await SignUpAsync(client));
        using var refreshed = await client.PostAsJsonAsync(RefreshUrl, new { refreshToken = first.RefreshToken });
        var second = await ReadSessionAsync(refreshed);

        clock.Advance(TimeSpan.FromSeconds(31));
        using var stolen = await client.PostAsJsonAsync(RefreshUrl, new { refreshToken = first.RefreshToken });
        using var afterTheft = await client.PostAsJsonAsync(RefreshUrl, new { refreshToken = second.RefreshToken });

        await AssertProblemAsync(stolen, ErrorCodes.RefreshTokenInvalid);
        // The family is revoked: the newer, never used token no longer works either.
        await AssertProblemAsync(afterTheft, ErrorCodes.RefreshTokenInvalid);
    }

    [Fact]
    public async Task Expired_refresh_token_is_rejected()
    {
        var clock = new MutableTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var session = await SignInAsync(client, await SignUpAsync(client));

        clock.Advance(TimeSpan.FromDays(7) + TimeSpan.FromSeconds(1));
        using var response = await client.PostAsJsonAsync(RefreshUrl, new { refreshToken = session.RefreshToken });

        await AssertProblemAsync(response, ErrorCodes.RefreshTokenInvalid);
    }

    [Fact]
    public async Task Refreshed_access_token_works_on_a_protected_endpoint()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var session = await SignInAsync(client, await SignUpAsync(client));
        using var refreshed = await client.PostAsJsonAsync(RefreshUrl, new { refreshToken = session.RefreshToken });
        var second = await ReadSessionAsync(refreshed);

        using var request = new HttpRequestMessage(HttpMethod.Get, "/" + ProtectedProbeController.Path);
        request.Headers.Authorization = new("Bearer", second.AccessToken);
        using var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    public async Task Sign_out_with_missing_token_returns_204_without_a_database(string? refreshToken)
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();

        using var response = await client.PostAsJsonAsync(SignOutUrl, new { refreshToken });

        await AssertNoContentAsync(response);
    }

    [Fact]
    public async Task Sign_out_ends_the_session_and_its_refresh_token_stops_working()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var session = await SignInAsync(client, await SignUpAsync(client));

        using var signedOut = await client.PostAsJsonAsync(SignOutUrl, new { refreshToken = session.RefreshToken });
        using var refreshed = await client.PostAsJsonAsync(RefreshUrl, new { refreshToken = session.RefreshToken });

        await AssertNoContentAsync(signedOut);
        await AssertProblemAsync(refreshed, ErrorCodes.RefreshTokenInvalid);
    }

    [Fact]
    public async Task Sign_out_with_an_already_rotated_token_also_ends_the_newer_one()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var first = await SignInAsync(client, await SignUpAsync(client));
        using var rotated = await client.PostAsJsonAsync(RefreshUrl, new { refreshToken = first.RefreshToken });
        var second = await ReadSessionAsync(rotated);

        // E.g. another tab refreshed a moment ago, and this tab still sends the old token.
        using var signedOut = await client.PostAsJsonAsync(SignOutUrl, new { refreshToken = first.RefreshToken });
        using var refreshed = await client.PostAsJsonAsync(RefreshUrl, new { refreshToken = second.RefreshToken });

        await AssertNoContentAsync(signedOut);
        await AssertProblemAsync(refreshed, ErrorCodes.RefreshTokenInvalid);
    }

    [Fact]
    public async Task Sign_out_keeps_the_other_sessions_of_the_user()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var email = await SignUpAsync(client);
        var thisDevice = await SignInAsync(client, email);
        var otherDevice = await SignInAsync(client, email);

        using var signedOut = await client.PostAsJsonAsync(SignOutUrl, new { refreshToken = thisDevice.RefreshToken });
        using var refreshed = await client.PostAsJsonAsync(RefreshUrl, new { refreshToken = otherDevice.RefreshToken });

        await AssertNoContentAsync(signedOut);
        Assert.Equal(HttpStatusCode.OK, refreshed.StatusCode);
    }

    [Fact]
    public async Task Sign_out_rejects_the_access_token_of_this_session_at_once_and_keeps_the_other_one()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var email = await SignUpAsync(client);
        var thisDevice = await SignInAsync(client, email);
        var otherDevice = await SignInAsync(client, email);

        using var signedOut = await client.PostAsJsonAsync(SignOutUrl, new { refreshToken = thisDevice.RefreshToken });
        using var other = await SendProbeAsync(client, otherDevice.AccessToken);
        using var signedOutSession = await SendProbeAsync(client, thisDevice.AccessToken);

        await AssertNoContentAsync(signedOut);
        Assert.Equal(HttpStatusCode.OK, other.StatusCode);
        await AssertProblemAsync(signedOutSession, ErrorCodes.Unauthorized);
    }

    [Fact]
    public async Task Sign_out_twice_and_with_an_unknown_token_returns_the_same_204()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var session = await SignInAsync(client, await SignUpAsync(client));

        using var first = await client.PostAsJsonAsync(SignOutUrl, new { refreshToken = session.RefreshToken });
        using var second = await client.PostAsJsonAsync(SignOutUrl, new { refreshToken = session.RefreshToken });
        using var unknown = await client.PostAsJsonAsync(SignOutUrl, new { refreshToken = "unknown-refresh-token" });

        await AssertNoContentAsync(first);
        await AssertNoContentAsync(second);
        await AssertNoContentAsync(unknown);
    }

    /// <param name="clock">Replaces the API's clock, e.g. to pass the grace period; null keeps the real one.</param>
    private static async Task<ApiFactory> DatabaseFactoryAsync(TimeProvider? clock = null) => new(
        connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(),
        configureServices: services =>
        {
            ProtectedProbeController.AddTo(services);
            if (clock is not null)
            {
                services.AddSingleton(clock);
            }
        });

    private static async Task<string> SignUpAsync(HttpClient client)
    {
        var email = $"session.{Guid.NewGuid():N}@example.com";
        using var response = await client.PostAsJsonAsync(SignUpUrl, new { email, password = Password });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return email;
    }

    private static async Task<Session> SignInAsync(HttpClient client, string email)
    {
        using var response = await client.PostAsJsonAsync(SignInUrl, new { email, password = Password });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return await ReadSessionAsync(response);
    }

    private static async Task<HttpResponseMessage> SendProbeAsync(HttpClient client, string accessToken)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, "/" + ProtectedProbeController.Path);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        return await client.SendAsync(request);
    }

    private static async Task<Session> ReadSessionAsync(HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<Session>())!;

    private static async Task AssertProblemAsync(
        HttpResponseMessage response,
        string expectedCode,
        HttpStatusCode expectedStatus = HttpStatusCode.Unauthorized)
    {
        Assert.Equal(expectedStatus, response.StatusCode);
        Assert.Equal(ApiProblems.ContentType, response.Content.Headers.ContentType?.MediaType);

        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(expectedCode, problem.RootElement.GetProperty("code").GetString());
        // One code and nothing else: no field list that could hint at what was wrong.
        Assert.False(problem.RootElement.TryGetProperty("errors", out _));
    }

    /// <summary>The same empty answer in every case, so it reveals nothing about the token.</summary>
    private static async Task AssertNoContentAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Empty(await response.Content.ReadAsByteArrayAsync());
    }

    private sealed record Session(string AccessToken, string RefreshToken);
}