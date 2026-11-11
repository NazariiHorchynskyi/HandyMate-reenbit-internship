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
/// <c>GET /api/providers/{id}</c>, onboarding and the profile edit (1.5-T1), and data isolation between Providers
/// (1.3-T5, NFR8). The database tests run on the test SQL Server container (<see cref="SqlServerTestDatabase"/>).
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

    [Theory]
    [InlineData("GET", "")]
    [InlineData("POST", "/onboarding")]
    [InlineData("PUT", "")]
    public async Task No_token_returns_401(string method, string path)
    {
        using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        using var request = new HttpRequestMessage(new HttpMethod(method), $"/api/providers/{Guid.NewGuid()}{path}");
        if (method != "GET")
        {
            request.Content = JsonContent.Create(new { businessName = "Ace", phone = ValidPhone, phones = new[] { ValidPhone }, version = 0 });
        }

        using var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(ErrorCodes.Unauthorized, problem.RootElement.GetProperty("code").GetString());
    }

    [Fact]
    public async Task Fresh_account_reads_an_empty_profile()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client, "America/Chicago");

        using var response = await GetProviderAsync(client, provider.AccessToken, provider.Id);

        var body = await AssertProfileAsync(response);
        Assert.Equal(JsonValueKind.Null, body.GetProperty("businessName").ValueKind);
        Assert.Empty(body.GetProperty("phones").EnumerateArray());
        Assert.Equal(JsonValueKind.Null, body.GetProperty("address").ValueKind);
        Assert.Equal(0, body.GetProperty("version").GetInt32());
        Assert.False(body.GetProperty("readyToSend").GetBoolean());
    }

    [Fact]
    public async Task Onboarding_saves_the_name_and_the_normalized_phone()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client, "America/Chicago");

        using var response = await PostOnboardingAsync(client, provider, new { businessName = "Ace", phone = ValidPhone });

        var body = await AssertProfileAsync(response);
        Assert.Equal(provider.Id, body.GetProperty("id").GetGuid());
        Assert.Equal("Ace", body.GetProperty("businessName").GetString());
        Assert.Equal(["5552345678"], Phones(body));
        Assert.Equal(1, body.GetProperty("version").GetInt32());
        Assert.True(body.GetProperty("readyToSend").GetBoolean());
        Assert.Equal("America/Chicago", body.GetProperty("timeZoneId").GetString());

        // The read answer is the same profile.
        using var read = await GetProviderAsync(client, provider.AccessToken, provider.Id);
        Assert.Equal(body.GetRawText(), (await AssertProfileAsync(read)).GetRawText());
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData(null)]
    public async Task Onboarding_without_a_phone_returns_phone_required(string? phone)
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client, "America/Chicago");

        using var response = await PostOnboardingAsync(client, provider, new { businessName = "Ace", phone });

        Assert.Equal([("phone", ErrorCodes.PhoneRequired)], await AssertValidationFailedAsync(response));
    }

    [Fact]
    public async Task Onboarding_with_a_phone_only_is_saved_but_not_ready_to_send()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client, "America/Chicago");

        using var response = await PostOnboardingAsync(client, provider, new { businessName = (string?)null, phone = "555.234.5678" });

        var body = await AssertProfileAsync(response);
        Assert.Equal(JsonValueKind.Null, body.GetProperty("businessName").ValueKind);
        Assert.Equal(["5552345678"], Phones(body));
        Assert.False(body.GetProperty("readyToSend").GetBoolean());
    }

    [Fact]
    public async Task Onboarding_again_replaces_the_first_phone_and_keeps_the_others()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client, "America/Chicago");
        using (var edit = await PutProviderAsync(client, provider, FullProfile(version: 0)))
        {
            Assert.Equal(HttpStatusCode.OK, edit.StatusCode);
        }

        using var response = await PostOnboardingAsync(client, provider, new { businessName = "Ace Plumbing", phone = "555-222-3333" });

        var body = await AssertProfileAsync(response);
        Assert.Equal(["5552223333", "5552345678", "5557776666"], Phones(body));
        Assert.Equal(2, body.GetProperty("version").GetInt32());
    }

    [Fact]
    public async Task Edit_saves_the_whole_profile_with_the_phones_in_the_sent_order()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client, "America/Chicago");
        using (var onboarding = await PostOnboardingAsync(client, provider, new { businessName = "Ace", phone = ValidPhone }))
        {
            Assert.Equal(HttpStatusCode.OK, onboarding.StatusCode);
        }

        using var response = await PutProviderAsync(client, provider, FullProfile(version: 1));

        var body = await AssertProfileAsync(response);
        Assert.Equal("Ace Cleaning", body.GetProperty("businessName").GetString());
        Assert.Equal(["5559998888", "5552345678", "5557776666"], Phones(body));
        var address = body.GetProperty("address");
        Assert.Equal("12 Main St", address.GetProperty("street").GetString());
        Assert.Equal("Apt 4", address.GetProperty("apartment").GetString());
        Assert.Equal("Austin", address.GetProperty("city").GetString());
        Assert.Equal("TX", address.GetProperty("state").GetString());
        Assert.Equal("78701-1234", address.GetProperty("zip").GetString());
        Assert.Equal(2, body.GetProperty("version").GetInt32());
        Assert.True(body.GetProperty("readyToSend").GetBoolean());

        using var read = await GetProviderAsync(client, provider.AccessToken, provider.Id);
        Assert.Equal(body.GetRawText(), (await AssertProfileAsync(read)).GetRawText());
    }

    [Fact]
    public async Task Edit_without_phones_returns_phones_required()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client, "America/Chicago");

        using var response = await PutProviderAsync(
            client,
            provider,
            new { businessName = "Ace", phones = Array.Empty<string>(), address = (object?)null, version = 0 });

        Assert.Equal([("phones", ErrorCodes.PhonesRequired)], await AssertValidationFailedAsync(response));
    }

    [Fact]
    public async Task Edit_returns_every_field_error_at_once()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client, "America/Chicago");

        // Name 31 characters, phones[1] "123", state "XX", ZIP "1234" and a whole address of 101 characters.
        using var response = await PutProviderAsync(client, provider, new
        {
            businessName = new string('a', 31),
            phones = new[] { ValidPhone, "123" },
            address = new { street = new string('s', 89), apartment = (string?)null, city = "Austin", state = "XX", zip = "1234" },
            version = 0,
        });

        Assert.Equal(
            [
                ("businessName", ErrorCodes.ProfileTooLong),
                ("phones[1]", ErrorCodes.PhoneInvalid),
                ("address", ErrorCodes.ProfileTooLong),
                ("address.state", ErrorCodes.StateInvalid),
                ("address.zip", ErrorCodes.ZipInvalid),
            ],
            await AssertValidationFailedAsync(response));
    }

    [Fact]
    public async Task Edit_with_a_partial_address_keeps_the_other_parts_null()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client, "America/Chicago");

        using var response = await PutProviderAsync(client, provider, new
        {
            businessName = "Ace",
            phones = new[] { ValidPhone },
            address = new { street = "", apartment = (string?)null, city = "  Austin ", state = " ", zip = (string?)null },
            version = 0,
        });

        var address = (await AssertProfileAsync(response)).GetProperty("address");
        Assert.Equal("Austin", address.GetProperty("city").GetString());
        Assert.Equal(JsonValueKind.Null, address.GetProperty("street").ValueKind);
        Assert.Equal(JsonValueKind.Null, address.GetProperty("apartment").ValueKind);
        Assert.Equal(JsonValueKind.Null, address.GetProperty("state").ValueKind);
        Assert.Equal(JsonValueKind.Null, address.GetProperty("zip").ValueKind);
    }

    [Fact]
    public async Task Edit_with_a_stale_version_returns_409_changed_elsewhere()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client, "America/Chicago");
        using (var firstEdit = await PutProviderAsync(client, provider, FullProfile(version: 0)))
        {
            Assert.Equal(HttpStatusCode.OK, firstEdit.StatusCode);
        }

        // Another device still has version 0.
        using var response = await PutProviderAsync(
            client,
            provider,
            new { businessName = "Other", phones = OtherPhones, address = (object?)null, version = 0 });

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal(ApiProblems.ContentType, response.Content.Headers.ContentType?.MediaType);
        Assert.True(response.Headers.CacheControl?.NoStore);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(ErrorCodes.ChangedElsewhere, problem.RootElement.GetProperty("code").GetString());
        Assert.Equal(409, problem.RootElement.GetProperty("status").GetInt32());

        using var read = await GetProviderAsync(client, provider.AccessToken, provider.Id);
        var body = await AssertProfileAsync(read);
        Assert.Equal("Ace Cleaning", body.GetProperty("businessName").GetString());
        Assert.Equal(1, body.GetProperty("version").GetInt32());
    }

    [Fact]
    public async Task Onboarding_and_edit_of_another_Provider_return_the_same_404_as_a_missing_id()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var providerA = await SignUpAsync(client, "America/Chicago");
        var providerB = await SignUpAsync(client, "America/Denver");
        var onboarding = new { businessName = "Ace", phone = ValidPhone };

        using var foreignOnboarding = await PostOnboardingAsync(client, providerA with { Id = providerB.Id }, onboarding);
        using var missingOnboarding = await PostOnboardingAsync(client, providerA with { Id = Guid.NewGuid() }, onboarding);
        using var foreignEdit = await PutProviderAsync(client, providerA with { Id = providerB.Id }, FullProfile(version: 0));
        using var missingEdit = await PutProviderAsync(client, providerA with { Id = Guid.NewGuid() }, FullProfile(version: 0));

        var missingBody = await AssertNotFoundProblemAsync(missingOnboarding);
        Assert.Equal(missingBody, await AssertNotFoundProblemAsync(foreignOnboarding));
        Assert.Equal(missingBody, await AssertNotFoundProblemAsync(foreignEdit));
        Assert.Equal(missingBody, await AssertNotFoundProblemAsync(missingEdit));

        // B's profile is untouched, and A's own profile was not changed either.
        using var readB = await GetProviderAsync(client, providerB.AccessToken, providerB.Id);
        var bodyB = await AssertProfileAsync(readB);
        Assert.Equal(0, bodyB.GetProperty("version").GetInt32());
        Assert.Empty(bodyB.GetProperty("phones").EnumerateArray());
        using var readA = await GetProviderAsync(client, providerA.AccessToken, providerA.Id);
        Assert.Equal(0, (await AssertProfileAsync(readA)).GetProperty("version").GetInt32());
    }

    private const string ValidPhone = "(555) 234-5678";

    private static readonly string[] OtherPhones = ["5553456789"];

    /// <summary>A full edit body: name, three phones in a chosen order and a whole address.</summary>
    private static object FullProfile(int version) => new
    {
        businessName = "Ace Cleaning",
        phones = new[] { "555-999-8888", ValidPhone, "+1 555 777 6666" },
        address = new { street = "12 Main St", apartment = "Apt 4", city = "Austin", state = "TX", zip = "78701-1234" },
        version,
    };

    private static async Task<HttpResponseMessage> PostOnboardingAsync(HttpClient client, SignedUpProvider provider, object body)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, $"/api/providers/{provider.Id}/onboarding")
        {
            Content = JsonContent.Create(body),
        };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", provider.AccessToken);
        return await client.SendAsync(request);
    }

    private static async Task<HttpResponseMessage> PutProviderAsync(HttpClient client, SignedUpProvider provider, object body)
    {
        using var request = new HttpRequestMessage(HttpMethod.Put, $"/api/providers/{provider.Id}")
        {
            Content = JsonContent.Create(body),
        };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", provider.AccessToken);
        return await client.SendAsync(request);
    }

    /// <summary>Checks a 200 profile answer with <c>no-store</c> and returns its body.</summary>
    private static async Task<JsonElement> AssertProfileAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return json.RootElement.Clone();
    }

    /// <summary>Checks a 400 <c>validation.failed</c> answer with <c>no-store</c> and returns its field errors.</summary>
    private static async Task<(string Field, string Code)[]> AssertValidationFailedAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(ApiProblems.ContentType, response.Content.Headers.ContentType?.MediaType);
        Assert.True(response.Headers.CacheControl?.NoStore);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(ErrorCodes.ValidationFailed, problem.RootElement.GetProperty("code").GetString());
        return
        [
            .. problem.RootElement.GetProperty("errors").EnumerateArray()
                .Select(error => (error.GetProperty("field").GetString()!, error.GetProperty("code").GetString()!)),
        ];
    }

    private static string[] Phones(JsonElement profile) =>
        [.. profile.GetProperty("phones").EnumerateArray().Select(phone => phone.GetString()!)];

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
            ["address", "businessName", "id", "phones", "readyToSend", "timeZoneId", "trialStartedAt", "version"],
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