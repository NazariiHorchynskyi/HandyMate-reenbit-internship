using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Application.Auth;
using ServiceProvider.Application.Auth.SignUp;
using ServiceProvider.Application.Providers.GetProvider;
using ServiceProvider.Infrastructure.Identity;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary><c>GET /api/me</c> (1.3-T8; <c>providerId</c> from 1.5-T2; <c>timeZoneId</c> from 3.3-T2c).</summary>
public sealed class MeControllerTests
{
    private const string MeUrl = "/api/me";
    private const string SignUpUrl = "/api/auth/sign-up";
    private const string Password = "Password1";

    [Fact]
    public async Task Without_a_token_returns_401_unauthorized()
    {
        using var factory = new ApiFactory();
        using var client = factory.CreateClient();

        using var response = await client.GetAsync(MeUrl);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(ErrorCodes.Unauthorized, problem.RootElement.GetProperty("code").GetString());
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task With_a_token_returns_the_email_the_flag_the_provider_id_and_its_time_zone_and_is_not_cached(bool confirmed)
    {
        // No database: the account service and the Provider reader are replaced.
        using var factory = new ApiFactory(
            configureServices: services =>
            {
                services.AddScoped<IAccountService>(_ => new StubAccountService(new AccountEmail("stub@example.com", confirmed)));
                services.AddScoped<IProviderReader>(_ => new StubProviderReader("America/Los_Angeles"));
            });
        var providerId = Guid.NewGuid();
        using var client = SignedInClient(factory, providerId);

        using var response = await client.GetAsync(MeUrl);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(["email", "emailVerified", "providerId", "timeZoneId"], body.RootElement.EnumerateObject().Select(property => property.Name).Order(StringComparer.Ordinal));
        Assert.Equal("stub@example.com", body.RootElement.GetProperty("email").GetString());
        Assert.Equal(confirmed, body.RootElement.GetProperty("emailVerified").GetBoolean());
        // The Provider id of the access token, not one looked up by the user.
        Assert.Equal(providerId, body.RootElement.GetProperty("providerId").GetGuid());
        Assert.Equal("America/Los_Angeles", body.RootElement.GetProperty("timeZoneId").GetString());
    }

    [Fact]
    public async Task A_provider_whose_time_zone_is_not_found_returns_the_user_with_a_null_time_zone()
    {
        // The user must not be signed out because the time zone can't be read: the client uses the browser's zone.
        using var factory = new ApiFactory(
            configureServices: services =>
            {
                services.AddScoped<IAccountService>(_ => new StubAccountService(new AccountEmail("stub@example.com", true)));
                services.AddScoped<IProviderReader>(_ => new StubProviderReader(null));
            });
        var providerId = Guid.NewGuid();
        using var client = SignedInClient(factory, providerId);

        using var response = await client.GetAsync(MeUrl);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(providerId, body.RootElement.GetProperty("providerId").GetGuid());
        Assert.Equal(JsonValueKind.Null, body.RootElement.GetProperty("timeZoneId").ValueKind);
    }

    [Fact]
    public async Task Is_in_the_openapi_document()
    {
        using var factory = new ApiFactory("Development");
        using var client = factory.CreateClient();

        var document = await client.GetStringAsync(new Uri("/openapi/v1.json", UriKind.Relative), CancellationToken.None);

        Assert.Contains("\"/api/me\"", document, StringComparison.Ordinal);
        Assert.Contains("\"emailVerified\"", document, StringComparison.Ordinal);
        Assert.Contains("\"providerId\"", document, StringComparison.Ordinal);
        Assert.Contains("\"timeZoneId\"", document, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Database_that_cannot_be_reached_returns_500_not_401()
    {
        // A 401 would make the client end the session: a database problem must not sign anyone out (BUG-025).
        using var factory = new ApiFactory(connectionString: ApiFactory.UnreachableConnectionString);
        using var client = SignedInClient(factory, Guid.NewGuid());

        using var response = await client.GetAsync(MeUrl);

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
    }

    [Fact]
    public async Task The_flag_is_false_after_sign_up_and_true_after_confirming()
    {
        using var factory = new ApiFactory(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync());
        using var client = factory.CreateClient();
        var (email, accessToken) = await SignUpAsync(client);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);

        var before = await GetMeAsync(client);
        await ConfirmDirectlyAsync(factory, email);
        var after = await GetMeAsync(client);

        Assert.Equal(email, before.Email);
        Assert.False(before.EmailVerified);
        // Signed up with no time zone: the default one is stored and read back.
        Assert.Equal(SignUpCommandHandler.DefaultTimeZoneId, before.TimeZoneId);
        Assert.Equal(email, after.Email);
        Assert.True(after.EmailVerified);
    }

    [Fact]
    public async Task The_provider_id_opens_the_users_own_company_profile()
    {
        using var factory = new ApiFactory(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync());
        using var client = factory.CreateClient();
        var (_, accessToken) = await SignUpAsync(client);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);

        var me = await GetMeAsync(client);
        using var response = await client.GetAsync(new Uri($"/api/providers/{me.ProviderId}", UriKind.Relative));

        Assert.NotEqual(Guid.Empty, me.ProviderId);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var profile = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(me.ProviderId, profile.RootElement.GetProperty("id").GetGuid());
    }

    [Fact]
    public async Task Returns_the_user_in_the_token_and_not_another_one()
    {
        using var factory = new ApiFactory(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync());
        using var client = factory.CreateClient();
        var (first, _) = await SignUpAsync(client);
        var (second, secondToken) = await SignUpAsync(client);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", secondToken);

        var me = await GetMeAsync(client);

        Assert.Equal(second, me.Email);
        Assert.NotEqual(first, me.Email);
    }

    [Fact]
    public async Task A_token_of_a_deleted_user_returns_401_unauthorized()
    {
        using var factory = new ApiFactory(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync());
        using var client = factory.CreateClient();
        var (email, accessToken) = await SignUpAsync(client);
        await DeleteUserAsync(factory, email);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);

        using var response = await client.GetAsync(MeUrl);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(ErrorCodes.Unauthorized, problem.RootElement.GetProperty("code").GetString());
    }

    private sealed record MeBody(string Email, bool EmailVerified, Guid ProviderId, string? TimeZoneId);

    /// <summary>A Provider reader for tests with no database: every Provider has the given time zone (null: not found).</summary>
    private sealed class StubProviderReader(string? timeZoneId) : IProviderReader
    {
        public Task<ProviderProfile?> FindAsync(Guid providerId, CancellationToken cancellationToken) =>
            throw new NotSupportedException();

        public Task<string?> FindTimeZoneAsync(Guid providerId, CancellationToken cancellationToken) =>
            Task.FromResult(timeZoneId);
    }

    private static HttpClient SignedInClient(ApiFactory factory, Guid providerId)
    {
        var token = factory.Services.GetRequiredService<ITokenService>().IssueAccessToken(Guid.NewGuid(), providerId, Guid.NewGuid()).Token;
        var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client;
    }

    private static async Task<MeBody> GetMeAsync(HttpClient client)
    {
        using var response = await client.GetAsync(MeUrl);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<MeBody>())!;
    }

    private static async Task<(string Email, string AccessToken)> SignUpAsync(HttpClient client)
    {
        var email = $"me.{Guid.NewGuid():N}@example.com";
        using var response = await client.PostAsJsonAsync(SignUpUrl, new { email, password = Password });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return (email, json.RootElement.GetProperty("accessToken").GetString()!);
    }

    private static async Task ConfirmDirectlyAsync(ApiFactory factory, string email)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var user = await userManager.FindByEmailAsync(email);
        var token = await userManager.GenerateEmailConfirmationTokenAsync(user!);
        Assert.True((await userManager.ConfirmEmailAsync(user!, token)).Succeeded);
    }

    private static async Task DeleteUserAsync(ApiFactory factory, string email)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var user = await userManager.FindByEmailAsync(email);
        Assert.True((await userManager.DeleteAsync(user!)).Succeeded);
    }
}