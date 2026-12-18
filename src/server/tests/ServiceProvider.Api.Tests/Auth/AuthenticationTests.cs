using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Application.Auth;
using ServiceProvider.Application.Auth.Sessions;
using ServiceProvider.Infrastructure.Auth;

namespace ServiceProvider.Api.Tests.Auth;

/// <summary>Access token validation and the "protected by default" fallback policy (1.3-T2).</summary>
public sealed class AuthenticationTests
{
    private static readonly Guid UserId = Guid.NewGuid();
    private static readonly Guid ProviderId = Guid.NewGuid();

    [Fact]
    public async Task Valid_token_reaches_the_endpoint_with_sub_and_provider_id()
    {
        using var factory = CreateFactory();
        using var client = factory.CreateClient();
        var token = factory.Services.GetRequiredService<ITokenService>().IssueAccessToken(UserId, ProviderId, Guid.NewGuid()).Token;

        using var response = await SendProbeAsync(client, token);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<ProtectedProbeController.ProbeResponse>();
        Assert.Equal(new ProtectedProbeController.ProbeResponse(UserId.ToString(), ProviderId.ToString()), body);
    }

    [Fact]
    public async Task No_token_returns_401_unauthorized_problem()
    {
        using var factory = CreateFactory();
        using var client = factory.CreateClient();

        using var response = await SendProbeAsync(client, token: null);

        await AssertUnauthorizedAsync(response);
        Assert.Equal("Bearer", response.Headers.WwwAuthenticate.ToString());
    }

    [Fact]
    public async Task Expired_token_returns_401()
    {
        using var factory = CreateFactory();
        using var client = factory.CreateClient();
        var token = IssueAt(DateTimeOffset.UtcNow.AddHours(-2), ApiFactory.TestSigningKey);

        using var response = await SendProbeAsync(client, token);

        await AssertUnauthorizedAsync(response);
        Assert.Equal("Bearer error=\"invalid_token\"", response.Headers.WwwAuthenticate.ToString());
    }

    [Fact]
    public async Task Token_signed_with_another_key_returns_401()
    {
        using var factory = CreateFactory();
        using var client = factory.CreateClient();
        var token = IssueAt(DateTimeOffset.UtcNow, "another-key-another-key-another-key-0000");

        using var response = await SendProbeAsync(client, token);

        await AssertUnauthorizedAsync(response);
    }

    [Fact]
    public async Task Garbage_token_returns_401()
    {
        using var factory = CreateFactory();
        using var client = factory.CreateClient();

        using var response = await SendProbeAsync(client, "not-a-jwt");

        await AssertUnauthorizedAsync(response);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("not-a-guid")]
    [InlineData("00000000-0000-0000-0000-000000000000")]
    public async Task Correctly_signed_token_without_a_valid_provider_id_returns_401(string? providerId)
    {
        // Design Note 1.3-T5, decision C: rejected in OnTokenValidated, before any controller runs.
        using var factory = CreateFactory();
        using var client = factory.CreateClient();
        var token = SignWithTestKey(providerId);

        using var response = await SendProbeAsync(client, token);

        await AssertUnauthorizedAsync(response);
        Assert.Equal("Bearer error=\"invalid_token\"", response.Headers.WwwAuthenticate.ToString());
    }

    [Fact]
    public async Task Correctly_signed_token_with_two_provider_id_claims_returns_401()
    {
        // A JSON array becomes two provider_id claims; even two valid GUIDs are not one Provider.
        using var factory = CreateFactory();
        using var client = factory.CreateClient();
        var token = SignWithTestKey(new[] { Guid.NewGuid().ToString(), Guid.NewGuid().ToString() });

        using var response = await SendProbeAsync(client, token);

        await AssertUnauthorizedAsync(response);
        Assert.Equal("Bearer error=\"invalid_token\"", response.Headers.WwwAuthenticate.ToString());
    }

    [Fact]
    public async Task Hand_signed_token_with_a_valid_provider_id_is_accepted()
    {
        // The control for the test above: the same hand-made token passes when only the claim is right.
        using var factory = CreateFactory();
        using var client = factory.CreateClient();

        using var response = await SendProbeAsync(client, SignWithTestKey(ProviderId.ToString()));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("not-a-guid")]
    [InlineData("00000000-0000-0000-0000-000000000000")]
    public async Task Correctly_signed_token_without_a_valid_session_id_returns_401(string? sessionId)
    {
        // BUG-025: such a token (e.g. one from before the fix) cannot be matched to a session, so nothing could cancel it.
        using var factory = CreateFactory();
        using var client = factory.CreateClient();

        using var response = await SendProbeAsync(client, SignWithTestKey(ProviderId.ToString(), sessionId));

        await AssertUnauthorizedAsync(response);
        Assert.Equal("Bearer error=\"invalid_token\"", response.Headers.WwwAuthenticate.ToString());
    }

    [Fact]
    public async Task Session_that_cannot_be_checked_returns_500_and_never_reaches_the_endpoint()
    {
        // BUG-025: the token may be fine and the server is at fault, so not 401; and a check that failed lets nobody in.
        // The probe uses no database, so only the session check can fail here.
        using var factory = new ApiFactory(
            connectionString: ApiFactory.UnreachableConnectionString,
            configureServices: ProtectedProbeController.AddTo);
        using var client = factory.CreateClient();

        using var response = await SendProbeAsync(client, SignWithTestKey(ProviderId.ToString()));

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        Assert.Equal(ApiProblems.ContentType, response.Content.Headers.ContentType?.MediaType);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(ErrorCodes.Unexpected, problem.RootElement.GetProperty("code").GetString());
    }

    [Fact]
    public async Task Request_aborted_during_the_session_check_logs_no_error()
    {
        // BUG-025: a phone that loses its connection, or leaves the screen, is not a server error.
        var checkStarted = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        using var logs = new RecordingLoggerProvider();
        using var factory = new ApiFactory(configureServices: services =>
        {
            ProtectedProbeController.AddTo(services);
            services.AddSingleton<ILoggerProvider>(logs);
            services.AddScoped<IRefreshTokenStore>(provider => new StoreThatWaitsForTheAbort(
                checkStarted,
                provider.GetRequiredService<IHttpContextAccessor>().HttpContext!.RequestAborted));
        });
        using var client = factory.CreateClient();
        using var leaving = new CancellationTokenSource();

        var request = SendProbeAsync(client, SignWithTestKey(ProviderId.ToString()), leaving.Token);
        await checkStarted.Task.WaitAsync(TimeSpan.FromSeconds(10));
        await leaving.CancelAsync();
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => request);
        await WaitForAsync(() => logs.Text.Contains("Request finished", StringComparison.Ordinal));

        // Only what handles the request: with no database, the start of the API logs errors of its own.
        string[] requestErrors =
        [
            "Error Microsoft.AspNetCore.Authentication.",
            "Error Microsoft.AspNetCore.Diagnostics.",
            "Error ServiceProvider.Api.",
        ];
        Assert.DoesNotContain(
            logs.Text.Split('\n'),
            line => requestErrors.Any(category => line.StartsWith(category, StringComparison.Ordinal)));
    }

    [Theory]
    [InlineData("GET", "/api/status")]
    [InlineData("GET", "/health/live")]
    [InlineData("GET", "/health/ready")]
    [InlineData("POST", "/api/auth/sign-up")]
    [InlineData("POST", "/api/auth/sign-in")]
    [InlineData("POST", "/api/auth/refresh")]
    [InlineData("POST", "/api/auth/sign-out")]
    [InlineData("POST", "/api/auth/forgot-password")]
    [InlineData("POST", "/api/auth/reset-password/check")]
    [InlineData("POST", "/api/auth/reset-password")]
    public async Task Anonymous_endpoints_answer_without_a_token(string method, string url)
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();
        using var request = new HttpRequestMessage(new HttpMethod(method), url);
        if (method == "POST")
        {
            request.Content = JsonContent.Create(new { });
        }

        using var response = await client.SendAsync(request);

        // The status itself depends on the endpoint (no database here). Sign-in and refresh answer 401 themselves
        // for bad credentials or tokens; what must not happen is the token challenge (auth.unauthorized).
        Assert.False(response.Headers.WwwAuthenticate.Count > 0, "The endpoint asked for an access token.");
        if (response.StatusCode == HttpStatusCode.Unauthorized)
        {
            using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
            Assert.NotEqual(ErrorCodes.Unauthorized, problem.RootElement.GetProperty("code").GetString());
        }
    }

    [Fact]
    public void Only_the_expected_endpoints_are_anonymous()
    {
        using var factory = ApiFactory.Shared();

        var anonymous = factory.Services.GetRequiredService<EndpointDataSource>().Endpoints
            .OfType<RouteEndpoint>()
            .Where(endpoint => endpoint.Metadata.GetMetadata<IAllowAnonymous>() is not null)
            .Select(endpoint => endpoint.RoutePattern.RawText!.TrimStart('/'))
            .Order(StringComparer.Ordinal)
            .ToArray();

        // A new anonymous endpoint must be added here on purpose; everything else needs a token.
        Assert.Equal(
            [
                "api/auth/confirm-email",
                "api/auth/forgot-password",
                "api/auth/refresh",
                "api/auth/resend-confirmation-by-link",
                "api/auth/reset-password",
                "api/auth/reset-password/check",
                "api/auth/sign-in",
                "api/auth/sign-out",
                "api/auth/sign-up",
                "api/public/estimates/{token}",
                "api/public/estimates/{token}/approve",
                "api/public/estimates/{token}/reject",
                "api/public/estimates/{token}/version",
                "api/public/invoices/{token}",
                "api/public/invoices/{token}/pay",
                "api/public/invoices/{token}/reject",
                "api/public/invoices/{token}/version",
                "api/status",
                "health/live",
                "health/ready",

                // The Customer's hub of live updates (Story 6.7): the page has no account; Watch checks the link's token.
                "hubs/customer",
                "hubs/customer/negotiate",
            ],
            anonymous);
    }

    private static ApiFactory CreateFactory() => new(configureServices: ProtectedProbeController.AddTo);

    /// <summary>The check lasts until the client is gone, then stops if it was given the request's token, as a query does.</summary>
    private sealed class StoreThatWaitsForTheAbort(TaskCompletionSource started, CancellationToken requestAborted) : ActiveSessionStore
    {
        public override async Task<bool> IsSessionActiveAsync(Guid userId, Guid familyId, CancellationToken cancellationToken)
        {
            var aborted = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
            using var registration = requestAborted.Register(aborted.SetResult);
            started.SetResult();
            await aborted.Task;
            cancellationToken.ThrowIfCancellationRequested();
            return true;
        }
    }

    private static async Task WaitForAsync(Func<bool> condition)
    {
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(10));
        while (!condition())
        {
            await Task.Delay(20, timeout.Token);
        }
    }

    private static Task<HttpResponseMessage> SendProbeAsync(HttpClient client, string? token, CancellationToken cancellationToken = default)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, "/" + ProtectedProbeController.Path);
        if (token is not null)
        {
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        }

        return client.SendAsync(request, cancellationToken);
    }

    private static string IssueAt(DateTimeOffset now, string signingKey) =>
        new JwtTokenService(Options.Create(new JwtSettings { SigningKey = signingKey }), new FixedTimeProvider(now))
            .IssueAccessToken(UserId, ProviderId, Guid.NewGuid())
            .Token;

    /// <summary>
    /// A token signed with the API's test key, like a real one but with any (or no) provider_id value;
    /// an array value becomes several provider_id claims. The session id is valid.
    /// </summary>
    private static string SignWithTestKey(object? providerId) => SignWithTestKey(providerId, Guid.NewGuid().ToString());

    /// <summary>The same with any (or no) session id (<c>sid</c>) value.</summary>
    private static string SignWithTestKey(object? providerId, string? sessionId)
    {
        var settings = new JwtSettings { SigningKey = ApiFactory.TestSigningKey };
        var now = DateTime.UtcNow;
        var claims = new Dictionary<string, object>
        {
            [JwtRegisteredClaimNames.Sub] = UserId.ToString(),
            [JwtRegisteredClaimNames.Jti] = Guid.NewGuid().ToString(),
        };
        if (providerId is not null)
        {
            claims[JwtTokenService.ProviderIdClaim] = providerId;
        }

        if (sessionId is not null)
        {
            claims[JwtRegisteredClaimNames.Sid] = sessionId;
        }

        return new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = settings.Issuer,
            Audience = settings.Audience,
            IssuedAt = now,
            NotBefore = now,
            Expires = now.AddMinutes(5),
            Claims = claims,
            SigningCredentials = new SigningCredentials(JwtTokenService.CreateSigningKey(settings), SecurityAlgorithms.HmacSha256),
        });
    }

    private static async Task AssertUnauthorizedAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal(ApiProblems.ContentType, response.Content.Headers.ContentType?.MediaType);

        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(ErrorCodes.Unauthorized, problem.RootElement.GetProperty("code").GetString());
        Assert.Equal(401, problem.RootElement.GetProperty("status").GetInt32());
    }
}