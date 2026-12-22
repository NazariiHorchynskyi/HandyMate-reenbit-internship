using System.Globalization;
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
/// <c>GET /api/providers/{id}</c>, onboarding and the profile edit (1.5-T1), the Tax settings and time zone edit (1.8-T1),
/// and data isolation between Providers (1.3-T5, NFR8). The database tests run on the test SQL Server container (<see cref="SqlServerTestDatabase"/>).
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
        // A zone outside the US is stored as Eastern Time (BUG-040).
        await AssertOwnProfileAsync(client, providerB, "America/New_York");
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
        await AssertOwnProfileAsync(client, new SignedUpProvider(providerId, signedIn.AccessToken, email), "America/Denver");
        await AssertOwnProfileAsync(client, new SignedUpProvider(providerId, refreshed.AccessToken, email), "America/Denver");
    }

    [Fact]
    public async Task Id_that_is_not_a_guid_matches_no_route_and_returns_an_empty_404()
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();
        var token = factory.Services.GetRequiredService<ITokenService>().IssueAccessToken(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid()).Token;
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
    [InlineData("PUT", "/tax-and-time-zone")]
    public async Task No_token_returns_401(string method, string path)
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();
        using var request = new HttpRequestMessage(new HttpMethod(method), $"/api/providers/{Guid.NewGuid()}{path}");
        if (method != "GET")
        {
            request.Content = JsonContent.Create(new
            {
                businessName = "Ace",
                phone = ValidPhone,
                phones = new[] { ValidPhone },
                taxName = "Sales tax",
                taxRate = 8.875m,
                timeZoneId = "America/Chicago",
                version = 0,
            });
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
        Assert.Equal(provider.Email, body.GetProperty("email").GetString());
        Assert.Equal(0, body.GetProperty("version").GetInt32());
        Assert.False(body.GetProperty("readyToSend").GetBoolean());
        Assert.Equal(JsonValueKind.Null, body.GetProperty("taxName").ValueKind);
        Assert.Equal(0m, body.GetProperty("taxRate").GetDecimal());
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
    public async Task A_business_name_with_a_wrong_character_is_refused_by_onboarding_and_by_the_edit()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client, "America/Chicago");

        using var onboarding = await PostOnboardingAsync(client, provider, new { businessName = "Ace #1", phone = ValidPhone });
        Assert.Equal([("businessName", "profile.business_name_invalid")], await AssertValidationFailedAsync(onboarding));

        using var edit = await PutProviderAsync(
            client, provider, new { businessName = "\u041F\u043B\u0438\u0442\u043A\u0430", phones = new[] { ValidPhone }, version = 0 });
        Assert.Equal([("businessName", "profile.business_name_invalid")], await AssertValidationFailedAsync(edit));

        using var read = await GetProviderAsync(client, provider.AccessToken, provider.Id);
        Assert.Equal(JsonValueKind.Null, (await AssertProfileAsync(read)).GetProperty("businessName").ValueKind);
    }

    [Theory]
    [InlineData("  ")]
    [InlineData(null)]
    public async Task Onboarding_without_a_name_returns_business_name_required_and_saves_nothing(string? businessName)
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client, "America/Chicago");

        using var response = await PostOnboardingAsync(client, provider, new { businessName, phone = ValidPhone });

        Assert.Equal([("businessName", ErrorCodes.BusinessNameRequired)], await AssertValidationFailedAsync(response));
        using var read = await GetProviderAsync(client, provider.AccessToken, provider.Id);
        var body = await AssertProfileAsync(read);
        Assert.Empty(body.GetProperty("phones").EnumerateArray());
        Assert.Equal(0, body.GetProperty("version").GetInt32());
    }

    [Fact]
    public async Task Onboarding_with_nothing_returns_both_required_errors()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client, "America/Chicago");

        using var response = await PostOnboardingAsync(client, provider, new { businessName = (string?)null, phone = "" });

        Assert.Equal(
            [("businessName", ErrorCodes.BusinessNameRequired), ("phone", ErrorCodes.PhoneRequired)],
            await AssertValidationFailedAsync(response));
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
        Assert.Equal(["5552223333", "5552345678"], Phones(body));
        Assert.Equal("12 Main St, Apt 4", body.GetProperty("address").GetString());
        Assert.Equal(2, body.GetProperty("version").GetInt32());
    }

    [Fact]
    public async Task Edit_saves_the_whole_profile_with_the_phones_in_the_sent_order_and_the_address_cleaned_up()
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
        Assert.Equal(["5559998888", "5552345678"], Phones(body));
        Assert.Equal("12 Main St, Apt 4", body.GetProperty("address").GetString());
        Assert.Equal("Team@Ace-Cleaning.example", body.GetProperty("email").GetString());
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
            new { businessName = "Ace", phones = Array.Empty<string>(), address = (string?)null, version = 0 });

        Assert.Equal([("phones", ErrorCodes.PhonesRequired)], await AssertValidationFailedAsync(response));
    }

    [Fact]
    public async Task Edit_returns_every_field_error_at_once()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client, "America/Chicago");

        // Name empty, phones[1] "123" and an address of 101 characters containing "@".
        using var response = await PutProviderAsync(client, provider, new
        {
            businessName = "",
            phones = new[] { ValidPhone, "123" },
            address = "@" + new string('a', 100),
            version = 0,
        });

        Assert.Equal(
            [
                ("businessName", ErrorCodes.BusinessNameRequired),
                ("phones[1]", ErrorCodes.PhoneInvalid),
                ("address", ErrorCodes.ProfileTooLong),
                ("address", ErrorCodes.AddressInvalid),
            ],
            await AssertValidationFailedAsync(response));
    }

    [Fact]
    public async Task Edit_with_3_phones_returns_too_many_phones()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client, "America/Chicago");

        using var response = await PutProviderAsync(client, provider, new
        {
            businessName = "Ace",
            phones = new[] { ValidPhone, "5553456789", "5554567890" },
            address = (string?)null,
            version = 0,
        });

        Assert.Equal([("phones", ErrorCodes.TooManyPhones)], await AssertValidationFailedAsync(response));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("   ")]
    public async Task Edit_without_an_address_saves_no_address(string? address)
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client, "America/Chicago");
        using (var firstEdit = await PutProviderAsync(client, provider, FullProfile(version: 0)))
        {
            Assert.Equal(HttpStatusCode.OK, firstEdit.StatusCode);
        }

        using var response = await PutProviderAsync(client, provider, new { businessName = "Ace", phones = new[] { ValidPhone }, address, version = 1 });

        Assert.Equal(JsonValueKind.Null, (await AssertProfileAsync(response)).GetProperty("address").ValueKind);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public async Task Edit_without_an_email_clears_it_and_the_read_returns_null_not_the_sign_in_email(string? email)
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client, "America/Chicago");
        using (var firstEdit = await PutProviderAsync(client, provider, FullProfile(version: 0)))
        {
            Assert.Equal("Team@Ace-Cleaning.example", (await AssertProfileAsync(firstEdit)).GetProperty("email").GetString());
        }

        using var response = await PutProviderAsync(client, provider, new { businessName = "Ace", phones = new[] { ValidPhone }, email, version = 1 });

        var body = await AssertProfileAsync(response);
        Assert.Equal(JsonValueKind.Null, body.GetProperty("email").ValueKind);
        Assert.Equal(2, body.GetProperty("version").GetInt32());
        using var read = await GetProviderAsync(client, provider.AccessToken, provider.Id);
        Assert.Equal(JsonValueKind.Null, (await AssertProfileAsync(read)).GetProperty("email").ValueKind);
    }

    [Fact]
    public async Task Edit_without_the_email_property_at_all_clears_it()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client, "America/Chicago");

        using var response = await PutProviderAsync(client, provider, new { businessName = "Ace", phones = new[] { ValidPhone }, version = 0 });

        Assert.Equal(JsonValueKind.Null, (await AssertProfileAsync(response)).GetProperty("email").ValueKind);
    }

    [Theory]
    [InlineData("abc")]
    [InlineData("a b@c.com")]
    [InlineData("Name <a@b.com>")]
    public async Task Edit_with_a_bad_email_returns_email_invalid_together_with_the_other_field_errors(string email)
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client, "America/Chicago");

        using var response = await PutProviderAsync(client, provider, new { businessName = "", phones = new[] { ValidPhone }, email, version = 0 });

        Assert.Equal(
            [("businessName", ErrorCodes.BusinessNameRequired), ("email", ErrorCodes.ProfileEmailInvalid)],
            await AssertValidationFailedAsync(response));
        using var read = await GetProviderAsync(client, provider.AccessToken, provider.Id);
        Assert.Equal(provider.Email, (await AssertProfileAsync(read)).GetProperty("email").GetString());
    }

    [Fact]
    public async Task Edit_accepts_an_email_of_254_characters_and_refuses_255()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client, "America/Chicago");
        var atLimit = new string('a', 254 - "@example.com".Length) + "@example.com";
        var overLimit = "a" + atLimit;

        using var tooLong = await PutProviderAsync(client, provider, new { businessName = "Ace", phones = new[] { ValidPhone }, email = overLimit, version = 0 });
        using var saved = await PutProviderAsync(client, provider, new { businessName = "Ace", phones = new[] { ValidPhone }, email = atLimit, version = 0 });

        Assert.Equal([("email", ErrorCodes.ProfileTooLong)], await AssertValidationFailedAsync(tooLong));
        Assert.Equal(atLimit, (await AssertProfileAsync(saved)).GetProperty("email").GetString());
    }

    [Theory]
    [InlineData(255)]
    [InlineData(256)]
    public async Task Sign_up_with_a_long_email_succeeds_and_the_profile_email_is_empty(int length)
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var email = new string('a', length - "@example.com".Length) + "@example.com";

        using var signUp = await client.PostAsJsonAsync(SignUpUrl, new { email, password = Password, timeZoneId = "America/Chicago" });

        Assert.Equal(HttpStatusCode.Created, signUp.StatusCode);
        var tokens = await ReadTokensAsync(signUp);
        using var read = await GetProviderAsync(client, tokens.AccessToken, ReadProviderId(tokens.AccessToken));
        Assert.Equal(JsonValueKind.Null, (await AssertProfileAsync(read)).GetProperty("email").ValueKind);
    }

    [Fact]
    public async Task Edit_with_a_non_Latin_letter_in_the_address_returns_address_invalid()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client, "America/Chicago");

        using var response = await PutProviderAsync(client, provider, new
        {
            businessName = "Ace",
            phones = new[] { ValidPhone },
            address = "5 Calle Pe\u00F1a",
            version = 0,
        });

        Assert.Equal([("address", ErrorCodes.AddressInvalid)], await AssertValidationFailedAsync(response));
    }

    [Fact]
    public async Task Edit_turns_curly_quotes_in_the_address_into_straight_ones()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client, "America/Chicago");

        using var response = await PutProviderAsync(client, provider, new
        {
            businessName = "Ace",
            phones = new[] { ValidPhone },
            address = "12 O\u2019Brien St",
            version = 0,
        });

        Assert.Equal("12 O'Brien St", (await AssertProfileAsync(response)).GetProperty("address").GetString());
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
            new { businessName = "Other", phones = OtherPhones, address = (string?)null, version = 0 });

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

    [Fact]
    public async Task Tax_edit_saves_the_tax_and_the_time_zone_and_raises_the_version()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client, "America/Chicago");
        using (var onboarding = await PostOnboardingAsync(client, provider, new { businessName = "Ace", phone = ValidPhone }))
        {
            Assert.Equal(HttpStatusCode.OK, onboarding.StatusCode);
        }

        using var response = await PutTaxAndTimeZoneAsync(
            client,
            provider,
            new { taxName = "  Sales   tax ", taxRate = 8.875m, timeZoneId = "America/Denver", version = 1 });

        var body = await AssertProfileAsync(response);
        Assert.Equal("Sales tax", body.GetProperty("taxName").GetString());
        Assert.Equal("8.875", body.GetProperty("taxRate").GetRawText());
        Assert.Equal("America/Denver", body.GetProperty("timeZoneId").GetString());
        Assert.Equal(2, body.GetProperty("version").GetInt32());
        Assert.Equal("Ace", body.GetProperty("businessName").GetString());
        Assert.Equal(["5552345678"], Phones(body));

        // The read answer is the same profile.
        using var read = await GetProviderAsync(client, provider.AccessToken, provider.Id);
        Assert.Equal(body.GetRawText(), (await AssertProfileAsync(read)).GetRawText());
    }

    [Fact]
    public async Task Tax_edit_stores_the_listed_zone_for_another_name_of_it()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client, "America/Chicago");

        using var response = await PutTaxAndTimeZoneAsync(
            client, provider, new { taxRate = 0m, timeZoneId = "America/Detroit", version = 0 });

        Assert.Equal("America/New_York", (await AssertProfileAsync(response)).GetProperty("timeZoneId").GetString());
    }

    [Fact]
    public async Task Tax_edit_returns_a_rate_without_trailing_zeros_before_and_after_a_read()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client, "America/Chicago");

        using var response = await PutTaxAndTimeZoneAsync(
            client,
            provider,
            new { taxName = "Sales tax", taxRate = 8.500m, timeZoneId = "America/Chicago", version = 0 });

        Assert.Equal("8.5", (await AssertProfileAsync(response)).GetProperty("taxRate").GetRawText());
        using var read = await GetProviderAsync(client, provider.AccessToken, provider.Id);
        Assert.Equal("8.5", (await AssertProfileAsync(read)).GetProperty("taxRate").GetRawText());
    }

    [Fact]
    public async Task Tax_edit_with_rate_0_saves_no_tax_whatever_the_name()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client, "America/Chicago");
        using (var first = await PutTaxAndTimeZoneAsync(
            client, provider, new { taxName = "Sales tax", taxRate = 5m, timeZoneId = "America/Chicago", version = 0 }))
        {
            Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        }

        using var response = await PutTaxAndTimeZoneAsync(
            client,
            provider,
            new { taxName = "Tax 2 #", taxRate = 0m, timeZoneId = "America/Chicago", version = 1 });

        var body = await AssertProfileAsync(response);
        Assert.Equal(JsonValueKind.Null, body.GetProperty("taxName").ValueKind);
        Assert.Equal(0m, body.GetProperty("taxRate").GetDecimal());
        Assert.Equal(2, body.GetProperty("version").GetInt32());
    }

    [Theory]
    [InlineData("101")]
    [InlineData("8.8751")]
    public async Task Tax_edit_returns_every_field_error_at_once_and_saves_nothing(string taxRate)
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client, "America/Chicago");

        using var response = await PutTaxAndTimeZoneAsync(
            client,
            provider,
            new
            {
                taxName = "Tax 2",
                taxRate = decimal.Parse(taxRate, CultureInfo.InvariantCulture),
                timeZoneId = "Europe/Kyiv",
                version = 0,
            });

        Assert.Equal(
            [
                ("taxName", ErrorCodes.TaxNameInvalid),
                ("taxRate", ErrorCodes.TaxRateInvalid),
                ("timeZoneId", ErrorCodes.TimeZoneInvalid),
            ],
            await AssertValidationFailedAsync(response));
        using var read = await GetProviderAsync(client, provider.AccessToken, provider.Id);
        var body = await AssertProfileAsync(read);
        Assert.Equal(0, body.GetProperty("version").GetInt32());
        Assert.Equal("America/Chicago", body.GetProperty("timeZoneId").GetString());
    }

    [Fact]
    public async Task Tax_edit_with_a_rate_above_0_and_a_blank_name_returns_tax_name_required()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client, "America/Chicago");

        using var response = await PutTaxAndTimeZoneAsync(
            client,
            provider,
            new { taxName = "   ", taxRate = 5m, timeZoneId = "America/Chicago", version = 0 });

        Assert.Equal([("taxName", ErrorCodes.TaxNameRequired)], await AssertValidationFailedAsync(response));
    }

    [Fact]
    public async Task Tax_edit_without_a_rate_or_a_zone_returns_rate_required_and_zone_invalid()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client, "America/Chicago");

        using var response = await PutTaxAndTimeZoneAsync(client, provider, new { taxName = "Sales tax", version = 0 });

        Assert.Equal(
            [("taxRate", ErrorCodes.TaxRateRequired), ("timeZoneId", ErrorCodes.TimeZoneInvalid)],
            await AssertValidationFailedAsync(response));
    }

    [Fact]
    public async Task Tax_edit_with_the_rate_as_a_string_is_refused()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client, "America/Chicago");

        using var response = await PutTaxAndTimeZoneAsync(
            client,
            provider,
            new { taxName = "Sales tax", taxRate = "8.875", timeZoneId = "America/Chicago", version = 0 });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(ErrorCodes.ValidationFailed, problem.RootElement.GetProperty("code").GetString());
    }

    [Fact]
    public async Task Tax_edit_with_a_stale_version_returns_409_changed_elsewhere()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client, "America/Chicago");
        using (var profileEdit = await PutProviderAsync(client, provider, FullProfile(version: 0)))
        {
            Assert.Equal(HttpStatusCode.OK, profileEdit.StatusCode);
        }

        // Another device opened P-23 before the Company profile was saved: it still has version 0.
        using var response = await PutTaxAndTimeZoneAsync(
            client,
            provider,
            new { taxName = "Sales tax", taxRate = 5m, timeZoneId = "America/Denver", version = 0 });

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(ErrorCodes.ChangedElsewhere, problem.RootElement.GetProperty("code").GetString());

        using var read = await GetProviderAsync(client, provider.AccessToken, provider.Id);
        var body = await AssertProfileAsync(read);
        Assert.Equal(0m, body.GetProperty("taxRate").GetDecimal());
        Assert.Equal("America/Chicago", body.GetProperty("timeZoneId").GetString());
        Assert.Equal(1, body.GetProperty("version").GetInt32());
    }

    [Fact]
    public async Task Tax_edit_of_another_Provider_returns_the_same_404_as_a_missing_id_and_changes_nothing()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var providerA = await SignUpAsync(client, "America/Chicago");
        var providerB = await SignUpAsync(client, "America/Denver");
        var tax = new { taxName = "Sales tax", taxRate = 5m, timeZoneId = "Pacific/Honolulu", version = 0 };

        using var foreign = await PutTaxAndTimeZoneAsync(client, providerA with { Id = providerB.Id }, tax);
        using var missing = await PutTaxAndTimeZoneAsync(client, providerA with { Id = Guid.NewGuid() }, tax);

        Assert.Equal(await AssertNotFoundProblemAsync(missing), await AssertNotFoundProblemAsync(foreign));
        using var readB = await GetProviderAsync(client, providerB.AccessToken, providerB.Id);
        var bodyB = await AssertProfileAsync(readB);
        Assert.Equal(0, bodyB.GetProperty("version").GetInt32());
        Assert.Equal(0m, bodyB.GetProperty("taxRate").GetDecimal());
        Assert.Equal("America/Denver", bodyB.GetProperty("timeZoneId").GetString());
    }

    private const string ValidPhone = "(555) 234-5678";

    private static readonly string[] OtherPhones = ["5553456789"];

    /// <summary>A full edit body: name, two phones in a chosen order and an address that needs cleaning up.</summary>
    private static object FullProfile(int version) => new
    {
        businessName = "Ace Cleaning",
        phones = new[] { "555-999-8888", ValidPhone },
        address = "  12  Main St, Apt 4 ",
        email = "  Team@Ace-Cleaning.example ",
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

    private static async Task<HttpResponseMessage> PutTaxAndTimeZoneAsync(HttpClient client, SignedUpProvider provider, object body)
    {
        using var request = new HttpRequestMessage(HttpMethod.Put, $"/api/providers/{provider.Id}/tax-and-time-zone")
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
        await ApiFactory.SharedWithDatabaseAsync();

    /// <summary>Signs a new Provider up through the API; the Provider id is read from its access token.</summary>
    private static async Task<SignedUpProvider> SignUpAsync(HttpClient client, string timeZoneId)
    {
        var email = $"providers.{Guid.NewGuid():N}@example.com";
        using var response = await client.PostAsJsonAsync(SignUpUrl, new { email, password = Password, timeZoneId });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        var tokens = await ReadTokensAsync(response);
        return new SignedUpProvider(ReadProviderId(tokens.AccessToken), tokens.AccessToken, email);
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
            ["address", "businessName", "email", "id", "logoUrl", "phones", "readyToSend", "taxName", "taxRate", "timeZoneId", "trialStartedAt", "version"],
            body.EnumerateObject().Select(property => property.Name).Order(StringComparer.Ordinal));
        Assert.Equal(provider.Id, body.GetProperty("id").GetGuid());
        Assert.Equal(JsonValueKind.Null, body.GetProperty("address").ValueKind);
        // Sign-up copies the sign-in email into the profile email.
        Assert.Equal(provider.Email, body.GetProperty("email").GetString());
        Assert.Equal(JsonValueKind.Null, body.GetProperty("logoUrl").ValueKind);
        Assert.Equal(JsonValueKind.Null, body.GetProperty("taxName").ValueKind);
        Assert.Equal(0m, body.GetProperty("taxRate").GetDecimal());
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

    private sealed record SignedUpProvider(Guid Id, string AccessToken, string? Email = null);

    private sealed record Tokens(string AccessToken, string RefreshToken);
}