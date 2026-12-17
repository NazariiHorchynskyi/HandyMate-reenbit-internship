using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.JsonWebTokens;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Infrastructure.Identity;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

public sealed class AuthControllerTests
{
    private const string SignUpUrl = "/api/auth/sign-up";
    private const string StrongPassword = "Password1";

    [Fact]
    public async Task Weak_password_returns_validation_failed_with_a_password_error()
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();

        using var response = await client.PostAsJsonAsync(SignUpUrl, new { email = "new@example.com", password = "password1" });

        var problem = await ReadProblemAsync(response, HttpStatusCode.BadRequest);
        Assert.Equal(ErrorCodes.ValidationFailed, problem.GetProperty("code").GetString());
        Assert.Equal([("password", ErrorCodes.PasswordTooWeak)], FieldErrors(problem));
    }

    [Fact]
    public async Task Invalid_email_returns_validation_failed_with_an_email_error()
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();

        using var response = await client.PostAsJsonAsync(SignUpUrl, new { email = "not-an-email", password = StrongPassword });

        var problem = await ReadProblemAsync(response, HttpStatusCode.BadRequest);
        Assert.Equal(ErrorCodes.ValidationFailed, problem.GetProperty("code").GetString());
        Assert.Equal([("email", ErrorCodes.EmailInvalid)], FieldErrors(problem));
    }

    [Fact]
    public async Task Invalid_email_and_weak_password_return_both_field_errors()
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();

        using var response = await client.PostAsJsonAsync(SignUpUrl, new { email = "not-an-email", password = "short" });

        var problem = await ReadProblemAsync(response, HttpStatusCode.BadRequest);
        Assert.Equal(ErrorCodes.ValidationFailed, problem.GetProperty("code").GetString());
        Assert.Equal(
            [("email", ErrorCodes.EmailInvalid), ("password", ErrorCodes.PasswordTooWeak)],
            FieldErrors(problem));
    }

    [Theory]
    [InlineData("{\"email\":")]
    [InlineData("{\"email\": 42, \"password\": true}")]
    [InlineData("")]
    public async Task Unreadable_body_returns_validation_failed_without_parser_details(string body)
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();
        using var content = new StringContent(body, Encoding.UTF8, "application/json");

        using var response = await client.PostAsync(SignUpUrl, content);

        var problem = await ReadProblemAsync(response, HttpStatusCode.BadRequest);
        Assert.Equal(["code", "status", "title", "type"], PropertyNames(problem));
        Assert.Equal(ErrorCodes.ValidationFailed, problem.GetProperty("code").GetString());
    }

    [Fact]
    public async Task Attempts_over_the_limit_return_429_rate_limit_exceeded()
    {
        using var factory = new ApiFactory(settings: new Dictionary<string, string?>
        {
            ["RateLimiting:SignUp:PermitLimit"] = "2",
            ["RateLimiting:SignUp:Window"] = "00:15:00",
        });
        using var client = factory.CreateClient();
        var weakRequest = new { email = "new@example.com", password = "weak" };

        // Failed attempts count too: they are what checking many emails looks like.
        for (var attempt = 0; attempt < 2; attempt++)
        {
            using var allowed = await client.PostAsJsonAsync(SignUpUrl, weakRequest);
            Assert.Equal(HttpStatusCode.BadRequest, allowed.StatusCode);
        }

        using var response = await client.PostAsJsonAsync(SignUpUrl, weakRequest);

        var problem = await ReadProblemAsync(response, HttpStatusCode.TooManyRequests);
        Assert.Equal(ErrorCodes.RateLimitExceeded, problem.GetProperty("code").GetString());
        Assert.NotNull(response.Headers.RetryAfter?.Delta);
    }

    [Fact]
    public async Task New_email_returns_201_with_a_one_hour_token_and_a_7_day_refresh_token_and_saves_user_and_provider()
    {
        using var factory = new ApiFactory(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(), useRealPasswordHasher: true);
        using var client = factory.CreateClient();
        var email = UniqueEmail("new");

        using var response = await client.PostAsJsonAsync(
            SignUpUrl, new { email, password = StrongPassword, timeZoneId = "America/Chicago" });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var token = new JsonWebToken(json.RootElement.GetProperty("accessToken").GetString());
        var expiresAt = json.RootElement.GetProperty("accessTokenExpiresAt").GetDateTimeOffset();
        Assert.Equal(TimeSpan.FromHours(1), token.ValidTo - token.IssuedAt);
        // exp in the token has whole seconds; the response has the exact time.
        Assert.True((expiresAt.UtcDateTime - token.ValidTo).Duration() < TimeSpan.FromSeconds(1));

        // Signed in like sign-in: a refresh token valid 7 days, stored only as its hash.
        var refreshToken = json.RootElement.GetProperty("refreshToken").GetString()!;
        var refreshExpiresAt = json.RootElement.GetProperty("refreshTokenExpiresAt").GetDateTimeOffset();
        Assert.Equal(43, refreshToken.Length);
        Assert.True((refreshExpiresAt - token.IssuedAt - TimeSpan.FromDays(7)).Duration() < TimeSpan.FromSeconds(5));

        await using var scope = factory.Services.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var user = await dbContext.Users.SingleAsync(u => u.Email == email);
        // Opt-out of Provider isolation: this scope has no signed-in Provider.
        var provider = await dbContext.Providers
            .IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter])
            .SingleAsync(p => p.UserId == user.Id);
        Assert.Equal(user.Id.ToString(), token.Subject);
        Assert.NotEqual(StrongPassword, user.PasswordHash);
        Assert.Equal(
            PasswordVerificationResult.Success,
            new PasswordHasher<ApplicationUser>().VerifyHashedPassword(user, user.PasswordHash!, StrongPassword));
        Assert.Equal("America/Chicago", provider.TimeZoneId);
        Assert.Equal(TimeSpan.Zero, provider.TrialStartedAt.Offset);
        var storedRefreshToken = await dbContext.RefreshTokens.SingleAsync(t => t.UserId == user.Id);
        Assert.Equal(SHA256.HashData(Encoding.UTF8.GetBytes(refreshToken)), storedRefreshToken.TokenHash);
        Assert.Null(storedRefreshToken.UsedAt);
    }

    [Fact]
    public async Task Email_with_an_apostrophe_is_accepted()
    {
        using var factory = new ApiFactory(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync());
        using var client = factory.CreateClient();

        using var response = await client.PostAsJsonAsync(SignUpUrl, new { email = UniqueEmail("o'brien"), password = StrongPassword });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
    }

    [Fact]
    public async Task Existing_email_in_any_case_returns_generic_sign_up_failed_without_field_or_token()
    {
        using var factory = new ApiFactory(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync());
        using var client = factory.CreateClient();
        var email = UniqueEmail("taken");
        using var first = await client.PostAsJsonAsync(SignUpUrl, new { email, password = StrongPassword });
        Assert.Equal(HttpStatusCode.Created, first.StatusCode);

        using var response = await client.PostAsJsonAsync(
            SignUpUrl, new { email = email.ToUpperInvariant(), password = StrongPassword });

        var problem = await ReadProblemAsync(response, HttpStatusCode.BadRequest);
        // Only the generic code: no "errors", no token, nothing that says the email is registered (D6).
        Assert.Equal(["code", "status", "title", "type"], PropertyNames(problem));
        Assert.Equal(ErrorCodes.SignUpFailed, problem.GetProperty("code").GetString());
    }

    private static string UniqueEmail(string localPart) => $"{localPart}.{Guid.NewGuid():N}@example.com";

    private static async Task<JsonElement> ReadProblemAsync(HttpResponseMessage response, HttpStatusCode expectedStatus)
    {
        Assert.Equal(expectedStatus, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);

        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal((int)expectedStatus, json.RootElement.GetProperty("status").GetInt32());
        return json.RootElement.Clone();
    }

    private static (string Field, string Code)[] FieldErrors(JsonElement problem) =>
        problem.GetProperty("errors").EnumerateArray()
            .Select(error => (error.GetProperty("field").GetString()!, error.GetProperty("code").GetString()!))
            .ToArray();

    private static string[] PropertyNames(JsonElement json) =>
        json.EnumerateObject().Select(property => property.Name).Order(StringComparer.Ordinal).ToArray();
}