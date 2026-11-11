using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// QA black-box tests for 1.5-T2 (issue #27): the API flow the onboarding screen (P-02) and the Jobs tab rely on.
/// Written from the requirements, the handoff and openapi.json only; error codes are the strings from openapi.json.
/// Each test signs up its own users in the shared container database (see SqlServerTestDatabase).
/// </summary>
public sealed class OnboardingQaTests
{
    private const string SignUpUrl = "/api/auth/sign-up";
    private const string SignInUrl = "/api/auth/sign-in";
    private const string MeUrl = "/api/me";
    private const string Password = "Password1";
    private const string TimeZone = "America/Chicago";
    private const string ValidPhone = "(555) 234-5678";
    private const string ValidPhoneDigits = "5552345678";

    // A1: GET /api/me returns a providerId after sign-up.
    [Fact]
    public async Task A1_After_sign_up_me_returns_a_provider_id()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);

        using var response = await SendAsync(client, HttpMethod.Get, MeUrl, user.AccessToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var me = await ReadJsonAsync(response);
        Assert.Equal(user.Email, me.GetProperty("email").GetString());
        Assert.False(me.GetProperty("emailVerified").GetBoolean());
        Assert.NotEqual(Guid.Empty, me.GetProperty("providerId").GetGuid());
    }

    // A2: the providerId is the same after signing in again (sign-in without a confirmed email is allowed).
    [Fact]
    public async Task A2_Provider_id_is_the_same_after_signing_in_again()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);

        var tokenAfterSignIn = await SignInAsync(client, user.Email);

        Assert.Equal(user.ProviderId, await GetProviderIdAsync(client, tokenAfterSignIn));
    }

    // A3: a new Provider has no name and no phone and is not ready to send.
    [Fact]
    public async Task A3_New_provider_has_no_name_or_phone_and_is_not_ready_to_send()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);

        var profile = await GetProfileAsync(client, user);

        Assert.Equal(JsonValueKind.Null, profile.GetProperty("businessName").ValueKind);
        Assert.Empty(profile.GetProperty("phones").EnumerateArray());
        Assert.False(profile.GetProperty("readyToSend").GetBoolean());
    }

    // A4: Continue with a valid name and phone saves them (AC 3, AC 5).
    [Fact]
    public async Task A4_Onboarding_with_valid_name_and_phone_saves_them()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);

        using var response = await OnboardAsync(client, user, "Joe's Plumbing", ValidPhone);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var saved = await ReadJsonAsync(response);
        Assert.Equal(user.ProviderId, saved.GetProperty("id").GetGuid());

        var profile = await GetProfileAsync(client, user);
        Assert.Equal("Joe's Plumbing", profile.GetProperty("businessName").GetString());
        Assert.Equal([ValidPhoneDigits], Phones(profile));
        Assert.True(profile.GetProperty("readyToSend").GetBoolean());
    }

    // A5: Skip for now makes no onboarding call; the profile stays empty, also after a later sign-in (AC 4, M30 D7).
    [Fact]
    public async Task A5_Skip_for_now_leaves_the_profile_without_name_and_phone()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);

        var tokenAfterSignIn = await SignInAsync(client, user.Email);
        var profile = await GetProfileAsync(client, user with { AccessToken = tokenAfterSignIn });

        Assert.Equal(JsonValueKind.Null, profile.GetProperty("businessName").ValueKind);
        Assert.Empty(profile.GetProperty("phones").EnumerateArray());
        Assert.False(profile.GetProperty("readyToSend").GetBoolean());
    }

    // A6, A6b: an empty or blank name returns profile.business_name_required ("Add your business name").
    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public async Task A6_Empty_name_returns_business_name_required_and_saves_nothing(string name)
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);

        using var response = await OnboardAsync(client, user, name, ValidPhone);

        var problem = await ReadProblemAsync(response, HttpStatusCode.BadRequest);
        Assert.Equal("validation.failed", problem.GetProperty("code").GetString());
        Assert.Equal([("businessName", "profile.business_name_required")], FieldErrors(problem));
        await AssertProfileIsEmptyAsync(client, user);
    }

    // A7: a name over 30 characters returns profile.too_long ("This is too long. Please shorten it.").
    [Fact]
    public async Task A7_Name_of_31_characters_returns_too_long()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);

        using var response = await OnboardAsync(client, user, new string('a', 31), ValidPhone);

        var problem = await ReadProblemAsync(response, HttpStatusCode.BadRequest);
        Assert.Equal("validation.failed", problem.GetProperty("code").GetString());
        Assert.Equal([("businessName", "profile.too_long")], FieldErrors(problem));
        await AssertProfileIsEmptyAsync(client, user);
    }

    // A7b: exactly 30 characters is accepted and saved in full.
    [Fact]
    public async Task A7b_Name_of_30_characters_is_saved_in_full()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var name = new string('a', 30);

        using var response = await OnboardAsync(client, user, name, ValidPhone);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(name, (await GetProfileAsync(client, user)).GetProperty("businessName").GetString());
    }

    // A8: an empty phone returns profile.phone_required ("Add your phone number", AC 2).
    [Fact]
    public async Task A8_Empty_phone_returns_phone_required()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);

        using var response = await OnboardAsync(client, user, "Joe's Plumbing", "");

        var problem = await ReadProblemAsync(response, HttpStatusCode.BadRequest);
        Assert.Equal("validation.failed", problem.GetProperty("code").GetString());
        Assert.Equal([("phone", "profile.phone_required")], FieldErrors(problem));
        await AssertProfileIsEmptyAsync(client, user);
    }

    // A9: a phone that is not a 10-digit US number returns profile.phone_invalid. US area codes and exchanges
    // start with 2-9, so (055), (155), 034 and 134 are invalid too.
    [Theory]
    [InlineData("555-1234")]
    [InlineData("55523456789")]
    [InlineData("+44 20 7946 0958")]
    [InlineData("+2 555 234 5678")]
    [InlineData("abc")]
    [InlineData("(055) 234-5678")]
    [InlineData("(155) 234-5678")]
    [InlineData("(555) 034-5678")]
    [InlineData("(555) 134-5678")]
    public async Task A9_Phone_that_is_not_a_10_digit_US_number_returns_phone_invalid(string phone)
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);

        using var response = await OnboardAsync(client, user, "Joe's Plumbing", phone);

        var problem = await ReadProblemAsync(response, HttpStatusCode.BadRequest);
        Assert.Equal("validation.failed", problem.GetProperty("code").GetString());
        Assert.Equal([("phone", "profile.phone_invalid")], FieldErrors(problem));
        await AssertProfileIsEmptyAsync(client, user);
    }

    // A10: both fields empty return both field errors at once.
    [Fact]
    public async Task A10_Both_fields_empty_return_both_errors_at_once()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);

        using var response = await OnboardAsync(client, user, "", "");

        var problem = await ReadProblemAsync(response, HttpStatusCode.BadRequest);
        Assert.Equal("validation.failed", problem.GetProperty("code").GetString());
        Assert.Equal(
            [("businessName", "profile.business_name_required"), ("phone", "profile.phone_required")],
            FieldErrors(problem).Order().ToArray());
    }

    // A11: the formats the handoff accepts: spaces, ( ) - . and a leading +1 or 1. Saved as 10 digits.
    [Theory]
    [InlineData("5552345678")]
    [InlineData("555 234 5678")]
    [InlineData("(555) 234-5678")]
    [InlineData("555.234.5678")]
    [InlineData("555-234-5678")]
    [InlineData("+1 555 234 5678")]
    [InlineData("+15552345678")]
    [InlineData("1-555-234-5678")]
    [InlineData("15552345678")]
    [InlineData("+1 (555) 234-5678")]
    [InlineData(" 555 234 5678 ")]
    public async Task A11_Accepted_phone_formats_are_saved_as_10_digits(string phone)
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);

        using var response = await OnboardAsync(client, user, "Joe's Plumbing", phone);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal([ValidPhoneDigits], Phones(await GetProfileAsync(client, user)));
    }

    // A12: saving a second time replaces the name and the first phone and raises the version.
    [Fact]
    public async Task A12_Saving_onboarding_again_replaces_name_and_phone()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        using var first = await OnboardAsync(client, user, "First Name LLC", ValidPhone);
        Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        var firstVersion = (await GetProfileAsync(client, user)).GetProperty("version").GetInt32();

        using var second = await OnboardAsync(client, user, "Second Name LLC", "(312) 555-0199");

        Assert.Equal(HttpStatusCode.OK, second.StatusCode);
        var profile = await GetProfileAsync(client, user);
        Assert.Equal("Second Name LLC", profile.GetProperty("businessName").GetString());
        Assert.Equal(["3125550199"], Phones(profile));
        Assert.True(profile.GetProperty("version").GetInt32() > firstVersion);
    }

    // A12b: a retry with the same body is accepted and keeps one phone.
    [Fact]
    public async Task A12b_Retry_with_the_same_body_is_accepted_and_keeps_one_phone()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);

        using var first = await OnboardAsync(client, user, "Joe's Plumbing", ValidPhone);
        using var retry = await OnboardAsync(client, user, "Joe's Plumbing", ValidPhone);

        Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        Assert.Equal(HttpStatusCode.OK, retry.StatusCode);
        Assert.Equal([ValidPhoneDigits], Phones(await GetProfileAsync(client, user)));
    }

    // A13: another user's provider id is refused with 404 and that profile is not changed (NFR8).
    [Fact]
    public async Task A13_Another_users_provider_id_returns_404_and_changes_nothing()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var intruder = await SignUpAsync(client);
        var victim = await SignUpAsync(client);

        using var onboarding = await OnboardAsync(client, intruder with { ProviderId = victim.ProviderId }, "Hijacked", ValidPhone);
        using var read = await SendAsync(client, HttpMethod.Get, ProviderUrl(victim.ProviderId), intruder.AccessToken);

        Assert.Equal("resource.not_found", (await ReadProblemAsync(onboarding, HttpStatusCode.NotFound)).GetProperty("code").GetString());
        Assert.Equal("resource.not_found", (await ReadProblemAsync(read, HttpStatusCode.NotFound)).GetProperty("code").GetString());
        await AssertProfileIsEmptyAsync(client, victim);
    }

    // A13b: an id that does not exist returns the same 404 as another user's id.
    [Fact]
    public async Task A13b_Unknown_provider_id_returns_the_same_404()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);

        using var response = await OnboardAsync(client, user with { ProviderId = Guid.NewGuid() }, "Joe's Plumbing", ValidPhone);

        var problem = await ReadProblemAsync(response, HttpStatusCode.NotFound);
        Assert.Equal("resource.not_found", problem.GetProperty("code").GetString());
        Assert.False(problem.TryGetProperty("errors", out _));
    }

    // A14, A14b: calls without a session, or with a broken token, get 401 auth.unauthorized.
    [Theory]
    [InlineData(null)]
    [InlineData("garbage")]
    public async Task A14_Calls_without_a_valid_session_return_401(string? token)
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);

        using var me = await SendAsync(client, HttpMethod.Get, MeUrl, token);
        using var profile = await SendAsync(client, HttpMethod.Get, ProviderUrl(user.ProviderId), token);
        using var onboarding = await SendAsync(
            client, HttpMethod.Post, OnboardingUrl(user.ProviderId), token, new { businessName = "Joe's Plumbing", phone = ValidPhone });

        foreach (var response in new[] { me, profile, onboarding })
        {
            var problem = await ReadProblemAsync(response, HttpStatusCode.Unauthorized);
            Assert.Equal("auth.unauthorized", problem.GetProperty("code").GetString());
        }

        await AssertProfileIsEmptyAsync(client, user);
    }

    // A15: onboarding keeps the time zone set at sign-up (AC 1).
    [Fact]
    public async Task A15_Onboarding_keeps_the_time_zone_from_sign_up()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);

        using var response = await OnboardAsync(client, user, "Joe's Plumbing", ValidPhone);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(TimeZone, (await GetProfileAsync(client, user)).GetProperty("timeZoneId").GetString());
    }

    private sealed record TestUser(string Email, string AccessToken, Guid ProviderId);

    private static async Task<ApiFactory> CreateFactoryAsync() =>
        new(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync());

    private static async Task<TestUser> SignUpAsync(HttpClient client)
    {
        var email = $"qa.onboarding.{Guid.NewGuid():N}@example.com";
        using var response = await client.PostAsJsonAsync(SignUpUrl, new { email, password = Password, timeZoneId = TimeZone });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var token = (await ReadJsonAsync(response)).GetProperty("accessToken").GetString()!;
        return new TestUser(email, token, await GetProviderIdAsync(client, token));
    }

    private static async Task<string> SignInAsync(HttpClient client, string email)
    {
        using var response = await client.PostAsJsonAsync(SignInUrl, new { email, password = Password });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await ReadJsonAsync(response)).GetProperty("accessToken").GetString()!;
    }

    private static async Task<Guid> GetProviderIdAsync(HttpClient client, string token)
    {
        using var response = await SendAsync(client, HttpMethod.Get, MeUrl, token);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await ReadJsonAsync(response)).GetProperty("providerId").GetGuid();
    }

    private static Task<HttpResponseMessage> OnboardAsync(HttpClient client, TestUser user, string? businessName, string? phone) =>
        SendAsync(client, HttpMethod.Post, OnboardingUrl(user.ProviderId), user.AccessToken, new { businessName, phone });

    private static async Task<JsonElement> GetProfileAsync(HttpClient client, TestUser user)
    {
        using var response = await SendAsync(client, HttpMethod.Get, ProviderUrl(user.ProviderId), user.AccessToken);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return await ReadJsonAsync(response);
    }

    private static async Task AssertProfileIsEmptyAsync(HttpClient client, TestUser user)
    {
        var profile = await GetProfileAsync(client, user);
        Assert.Equal(JsonValueKind.Null, profile.GetProperty("businessName").ValueKind);
        Assert.Empty(profile.GetProperty("phones").EnumerateArray());
    }

    private static async Task<HttpResponseMessage> SendAsync(
        HttpClient client, HttpMethod method, string url, string? token, object? body = null)
    {
        using var request = new HttpRequestMessage(method, url);
        if (token is not null)
        {
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        }

        if (body is not null)
        {
            request.Content = JsonContent.Create(body);
        }

        return await client.SendAsync(request);
    }

    private static string ProviderUrl(Guid id) => $"/api/providers/{id}";

    private static string OnboardingUrl(Guid id) => $"/api/providers/{id}/onboarding";

    private static async Task<JsonElement> ReadJsonAsync(HttpResponseMessage response)
    {
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return json.RootElement.Clone();
    }

    private static async Task<JsonElement> ReadProblemAsync(HttpResponseMessage response, HttpStatusCode expectedStatus)
    {
        Assert.Equal(expectedStatus, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await ReadJsonAsync(response);
        Assert.Equal((int)expectedStatus, problem.GetProperty("status").GetInt32());
        return problem;
    }

    private static string[] Phones(JsonElement profile) =>
        profile.GetProperty("phones").EnumerateArray().Select(phone => phone.GetString()!).ToArray();

    private static (string Field, string Code)[] FieldErrors(JsonElement problem) =>
        problem.GetProperty("errors").EnumerateArray()
            .Select(error => (error.GetProperty("field").GetString()!, error.GetProperty("code").GetString()!))
            .ToArray();
}
