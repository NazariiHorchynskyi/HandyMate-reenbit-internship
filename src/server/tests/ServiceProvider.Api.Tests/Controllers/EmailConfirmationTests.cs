using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Web;

using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Application.Auth;
using ServiceProvider.Application.Email;
using ServiceProvider.Infrastructure.Identity;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// <c>POST /api/auth/confirm-email</c> (anonymous), <c>POST /api/auth/resend-confirmation</c> (signed in, no body) and
/// <c>POST /api/auth/resend-confirmation-by-link</c> (anonymous, the <c>userId</c> from the link) (Story 1.2, 1.3-T8, 1.2-T8).
/// </summary>
public sealed partial class EmailConfirmationTests
{
    private const string SignUpUrl = "/api/auth/sign-up";
    private const string ConfirmUrl = "/api/auth/confirm-email";
    private const string ResendUrl = "/api/auth/resend-confirmation";
    private const string ResendByLinkUrl = "/api/auth/resend-confirmation-by-link";
    private const string StrongPassword = "Password1";

    // A short interval between emails to one address, so a test can resend without waiting a minute.
    private static readonly Dictionary<string, string?> ShortResendInterval = new()
    {
        ["EmailConfirmation:ResendInterval"] = "00:00:00.100",
    };

    private static readonly TimeSpan ShortResendDelay = TimeSpan.FromMilliseconds(300);

    [Fact]
    public async Task Confirm_with_an_unreadable_body_returns_validation_failed_without_parser_details()
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();
        using var content = new StringContent("{\"email\":", Encoding.UTF8, "application/json");

        using var response = await client.PostAsync(ConfirmUrl, content);

        var problem = await ReadProblemAsync(response, HttpStatusCode.BadRequest);
        Assert.Equal(["code", "status", "title", "type"], PropertyNames(problem));
        Assert.Equal(ErrorCodes.ValidationFailed, problem.GetProperty("code").GetString());
    }

    [Theory]
    [InlineData("not-a-guid", "token")]
    [InlineData("00000000-0000-0000-0000-000000000000", "token")]
    [InlineData("0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4d", "")]
    public async Task Confirm_with_a_malformed_link_returns_the_confirmation_link_invalid_code(string userId, string token)
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();

        using var response = await client.PostAsJsonAsync(ConfirmUrl, new { userId, token });

        var problem = await ReadProblemAsync(response, HttpStatusCode.BadRequest);
        Assert.Equal(["code", "status", "title", "type"], PropertyNames(problem));
        Assert.Equal(ErrorCodes.ConfirmationLinkInvalid, problem.GetProperty("code").GetString());
    }

    [Fact]
    public async Task Confirm_with_missing_values_returns_the_confirmation_link_invalid_code()
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();

        using var response = await client.PostAsJsonAsync(ConfirmUrl, new { });

        var problem = await ReadProblemAsync(response, HttpStatusCode.BadRequest);
        Assert.Equal(ErrorCodes.ConfirmationLinkInvalid, problem.GetProperty("code").GetString());
    }

    [Fact]
    public async Task Resend_without_a_token_returns_401_unauthorized_and_sends_nothing()
    {
        var sender = new RecordingEmailSender();
        using var factory = new ApiFactory(emailSender: sender);
        using var client = factory.CreateClient();

        using var response = await client.PostAsync(ResendUrl, content: null);

        var problem = await ReadProblemAsync(response, HttpStatusCode.Unauthorized);
        Assert.Equal(ErrorCodes.Unauthorized, problem.GetProperty("code").GetString());
        Assert.Empty(sender.Sent);
    }

    [Fact]
    public async Task Resend_with_an_invalid_token_returns_401_unauthorized()
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", "not-a-jwt");

        using var response = await client.PostAsync(ResendUrl, content: null);

        var problem = await ReadProblemAsync(response, HttpStatusCode.Unauthorized);
        Assert.Equal(ErrorCodes.Unauthorized, problem.GetProperty("code").GetString());
    }

    [Fact]
    public async Task Resend_for_a_user_with_a_confirmed_email_returns_202_and_sends_nothing_without_a_database()
    {
        var sender = new RecordingEmailSender();
        using var factory = new ApiFactory(
            emailSender: sender,
            configureServices: services => services.AddScoped<IAccountService>(_ => new StubAccountService(new AccountEmail("stub@example.com", EmailConfirmed: true))));
        using var client = SignedInClient(factory);

        using var response = await client.PostAsync(ResendUrl, content: null);

        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        Assert.Empty(sender.Sent);
    }

    [Fact]
    public async Task Resend_over_the_limit_returns_429_rate_limit_exceeded()
    {
        using var factory = new ApiFactory(
            settings: new Dictionary<string, string?>
            {
                ["RateLimiting:ResendConfirmation:PermitLimit"] = "2",
                ["RateLimiting:ResendConfirmation:Window"] = "00:15:00",
            },
            configureServices: services => services.AddScoped<IAccountService>(_ => new StubAccountService(new AccountEmail("stub@example.com", EmailConfirmed: true))));
        using var client = SignedInClient(factory);

        for (var attempt = 0; attempt < 2; attempt++)
        {
            using var allowed = await client.PostAsync(ResendUrl, content: null);
            Assert.Equal(HttpStatusCode.Accepted, allowed.StatusCode);
        }

        using var response = await client.PostAsync(ResendUrl, content: null);

        var problem = await ReadProblemAsync(response, HttpStatusCode.TooManyRequests);
        Assert.Equal(ErrorCodes.RateLimitExceeded, problem.GetProperty("code").GetString());
        Assert.NotNull(response.Headers.RetryAfter?.Delta);
    }

    [Fact]
    public async Task Confirm_over_the_limit_returns_429_rate_limit_exceeded()
    {
        using var factory = new ApiFactory(settings: new Dictionary<string, string?>
        {
            ["RateLimiting:ConfirmEmail:PermitLimit"] = "2",
            ["RateLimiting:ConfirmEmail:Window"] = "00:15:00",
        });
        using var client = factory.CreateClient();

        for (var attempt = 0; attempt < 2; attempt++)
        {
            using var allowed = await client.PostAsJsonAsync(ConfirmUrl, new { userId = "x", token = "y" });
            Assert.Equal(HttpStatusCode.BadRequest, allowed.StatusCode);
        }

        using var response = await client.PostAsJsonAsync(ConfirmUrl, new { userId = "x", token = "y" });

        var problem = await ReadProblemAsync(response, HttpStatusCode.TooManyRequests);
        Assert.Equal(ErrorCodes.RateLimitExceeded, problem.GetProperty("code").GetString());
    }

    [Fact]
    public async Task The_two_limits_are_separate_from_each_other_and_from_sign_up()
    {
        using var factory = new ApiFactory(
            settings: new Dictionary<string, string?>
            {
                ["RateLimiting:ResendConfirmation:PermitLimit"] = "1",
                ["RateLimiting:ConfirmEmail:PermitLimit"] = "1",
                ["RateLimiting:SignUp:PermitLimit"] = "1",
            },
            configureServices: services => services.AddScoped<IAccountService>(_ => new StubAccountService(new AccountEmail("stub@example.com", EmailConfirmed: true))));
        using var client = SignedInClient(factory);

        using var resend = await client.PostAsync(ResendUrl, content: null);
        using var confirm = await client.PostAsJsonAsync(ConfirmUrl, new { userId = "x", token = "y" });
        using var signUp = await client.PostAsJsonAsync(SignUpUrl, new { email = "not-an-email", password = "weak" });

        Assert.Equal(HttpStatusCode.Accepted, resend.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, confirm.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, signUp.StatusCode);
    }

    [Fact]
    public async Task The_endpoints_are_in_the_openapi_document()
    {
        using var factory = new ApiFactory("Development");
        using var client = factory.CreateClient();

        var document = await client.GetStringAsync(new Uri("/openapi/v1.json", UriKind.Relative), CancellationToken.None);

        Assert.Contains("\"/api/auth/confirm-email\"", document, StringComparison.Ordinal);
        Assert.Contains("\"/api/auth/resend-confirmation\"", document, StringComparison.Ordinal);
        Assert.Contains("\"/api/auth/resend-confirmation-by-link\"", document, StringComparison.Ordinal);
        Assert.Contains(ErrorCodes.ConfirmationLinkInvalid, document, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Sign_up_sends_the_link_and_following_it_confirms_the_email()
    {
        var sender = new RecordingEmailSender();
        using var factory = new ApiFactory(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(), emailSender: sender);
        using var client = factory.CreateClient();

        var (email, _) = await SignUpAsync(client);

        var message = Assert.Single(sender.Sent);
        Assert.Equal(email, message.To);
        Assert.False(await IsConfirmedAsync(factory, email));
        var (userId, token) = ReadLink(message);

        using var confirm = await client.PostAsJsonAsync(ConfirmUrl, new { userId, token });

        Assert.Equal(HttpStatusCode.NoContent, confirm.StatusCode);
        Assert.True(await IsConfirmedAsync(factory, email));
    }

    [Fact]
    public async Task Confirm_needs_no_token()
    {
        // The page an email link opens is often used by someone who is not signed in (or is signed in as another user).
        var sender = new RecordingEmailSender();
        using var factory = new ApiFactory(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(), emailSender: sender);
        using var signUpClient = factory.CreateClient();
        var (email, _) = await SignUpAsync(signUpClient);
        var (userId, token) = ReadLink(Assert.Single(sender.Sent));
        using var anonymous = factory.CreateClient();

        using var confirm = await anonymous.PostAsJsonAsync(ConfirmUrl, new { userId, token });

        Assert.Equal(HttpStatusCode.NoContent, confirm.StatusCode);
        Assert.True(await IsConfirmedAsync(factory, email));
    }

    [Fact]
    public async Task A_link_made_by_one_instance_confirms_in_a_second_instance_on_the_same_database()
    {
        // Stands for a restart, a new container or a second API: the key ring is in the database, not in the process.
        var sender = new RecordingEmailSender();
        string email;
        string userId;
        string token;
        using (var first = new ApiFactory(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(), emailSender: sender))
        using (var firstClient = first.CreateClient())
        {
            (email, _) = await SignUpAsync(firstClient);
            (userId, token) = ReadLink(Assert.Single(sender.Sent));
        }

        using var second = new ApiFactory(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync());
        using var secondClient = second.CreateClient();

        using var confirm = await secondClient.PostAsJsonAsync(ConfirmUrl, new { userId, token });

        Assert.Equal(HttpStatusCode.NoContent, confirm.StatusCode);
        Assert.True(await IsConfirmedAsync(second, email));
    }

    [Fact]
    public async Task Sign_up_with_a_taken_email_sends_no_second_link()
    {
        // D6: mailing the owner of a taken address would show that it is registered.
        var sender = new RecordingEmailSender();
        using var factory = new ApiFactory(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(), emailSender: sender);
        using var client = factory.CreateClient();
        var (email, _) = await SignUpAsync(client);

        using var again = await client.PostAsJsonAsync(SignUpUrl, new { email, password = StrongPassword });

        var problem = await ReadProblemAsync(again, HttpStatusCode.BadRequest);
        Assert.Equal(ErrorCodes.SignUpFailed, problem.GetProperty("code").GetString());
        Assert.Single(sender.Sent);
    }

    [Fact]
    public async Task Sign_up_still_succeeds_when_the_email_provider_fails()
    {
        // The account is saved before the send; the user can ask for a new link later.
        var sender = new RecordingEmailSender { Failure = new EmailSendException(EmailSendFailure.Unavailable, "smtp down at 10.0.0.5") };
        using var factory = new ApiFactory(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(), emailSender: sender);
        using var client = factory.CreateClient();
        var email = UniqueEmail("provider");

        using var response = await client.PostAsJsonAsync(SignUpUrl, new { email, password = StrongPassword });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.DoesNotContain("10.0.0.5", await response.Content.ReadAsStringAsync(), StringComparison.Ordinal);
        Assert.False(await IsConfirmedAsync(factory, email));
    }

    [Fact]
    public async Task Resend_after_the_interval_sends_a_new_link_that_confirms_the_email()
    {
        var sender = new RecordingEmailSender();
        using var factory = new ApiFactory(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(), emailSender: sender, settings: ShortResendInterval);
        using var client = factory.CreateClient();
        var (email, accessToken) = await SignUpAsync(client);
        await Task.Delay(ShortResendDelay);

        using var resend = await ResendAsync(client, accessToken);

        Assert.Equal(HttpStatusCode.Accepted, resend.StatusCode);
        Assert.Equal(2, sender.Sent.Count);
        Assert.Equal(email, sender.Sent[1].To);
        var (userId, token) = ReadLink(sender.Sent[1]);
        using var confirm = await client.PostAsJsonAsync(ConfirmUrl, new { userId, token });
        Assert.Equal(HttpStatusCode.NoContent, confirm.StatusCode);
        Assert.True(await IsConfirmedAsync(factory, email));
    }

    [Fact]
    public async Task Resend_signs_nobody_out()
    {
        // A new link changes the security stamp; a session must not depend on it (BUG-025).
        var sender = new RecordingEmailSender();
        using var factory = new ApiFactory(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(), emailSender: sender, settings: ShortResendInterval);
        using var client = factory.CreateClient();
        var (_, accessToken) = await SignUpAsync(client);
        await Task.Delay(ShortResendDelay);

        using var resend = await ResendAsync(client, accessToken);
        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/me");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        using var me = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.Accepted, resend.StatusCode);
        Assert.Equal(2, sender.Sent.Count);
        Assert.Equal(HttpStatusCode.OK, me.StatusCode);
    }

    [Fact]
    public async Task Resend_sends_only_to_the_user_in_the_token()
    {
        var sender = new RecordingEmailSender();
        using var factory = new ApiFactory(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(), emailSender: sender, settings: ShortResendInterval);
        using var client = factory.CreateClient();
        var (first, _) = await SignUpAsync(client);
        var (second, secondToken) = await SignUpAsync(client);
        await Task.Delay(ShortResendDelay);

        using var resend = await ResendAsync(client, secondToken);

        Assert.Equal(HttpStatusCode.Accepted, resend.StatusCode);
        // Both sign-ups sent one email each; the resend added one more, to the second user only.
        Assert.Equal([first, second, second], sender.Sent.Select(message => message.To));
    }

    [Fact]
    public async Task Resend_cancels_the_older_link()
    {
        var sender = new RecordingEmailSender();
        using var factory = new ApiFactory(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(), emailSender: sender, settings: ShortResendInterval);
        using var client = factory.CreateClient();
        var (email, accessToken) = await SignUpAsync(client);
        var (userId, firstToken) = ReadLink(Assert.Single(sender.Sent));
        await Task.Delay(ShortResendDelay);
        using var resend = await ResendAsync(client, accessToken);
        Assert.Equal(HttpStatusCode.Accepted, resend.StatusCode);
        var (_, secondToken) = ReadLink(sender.Sent[1]);

        using var older = await client.PostAsJsonAsync(ConfirmUrl, new { userId, token = firstToken });
        var problem = await ReadProblemAsync(older, HttpStatusCode.BadRequest);
        Assert.Equal(ErrorCodes.ConfirmationLinkInvalid, problem.GetProperty("code").GetString());
        Assert.False(await IsConfirmedAsync(factory, email));

        using var newer = await client.PostAsJsonAsync(ConfirmUrl, new { userId, token = secondToken });
        Assert.Equal(HttpStatusCode.NoContent, newer.StatusCode);
        Assert.True(await IsConfirmedAsync(factory, email));

        // Once confirmed, opening any link again does nothing and shows no error (a page refresh is fine).
        using var olderAgain = await client.PostAsJsonAsync(ConfirmUrl, new { userId, token = firstToken });
        Assert.Equal(HttpStatusCode.NoContent, olderAgain.StatusCode);
    }

    [Fact]
    public async Task A_token_that_cannot_be_read_returns_the_same_generic_400_and_nothing_about_keys()
    {
        // Stands for a link signed with a lost key ring: the token cannot be decrypted at all.
        var sender = new RecordingEmailSender();
        using var factory = new ApiFactory(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(), emailSender: sender);
        using var client = factory.CreateClient();
        var (email, _) = await SignUpAsync(client);
        var (userId, _) = ReadLink(Assert.Single(sender.Sent));
        var unreadable = Convert.ToBase64String(RandomNumberGenerator.GetBytes(64));

        using var response = await client.PostAsJsonAsync(ConfirmUrl, new { userId, token = unreadable });

        var body = await response.Content.ReadAsStringAsync();
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        using var json = JsonDocument.Parse(body);
        Assert.Equal(["code", "status", "title", "type"], PropertyNames(json.RootElement));
        Assert.Equal(ErrorCodes.ConfirmationLinkInvalid, json.RootElement.GetProperty("code").GetString());
        Assert.DoesNotContain("protect", body, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("crypto", body, StringComparison.OrdinalIgnoreCase);
        Assert.False(await IsConfirmedAsync(factory, email));
    }

    [Fact]
    public async Task Confirming_twice_returns_204_both_times()
    {
        var sender = new RecordingEmailSender();
        using var factory = new ApiFactory(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(), emailSender: sender);
        using var client = factory.CreateClient();
        await SignUpAsync(client);
        var (userId, token) = ReadLink(Assert.Single(sender.Sent));

        using var first = await client.PostAsJsonAsync(ConfirmUrl, new { userId, token });
        using var second = await client.PostAsJsonAsync(ConfirmUrl, new { userId, token });

        Assert.Equal(HttpStatusCode.NoContent, first.StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, second.StatusCode);
    }

    [Fact]
    public async Task Changed_token_or_unknown_user_returns_the_confirmation_link_invalid_code_and_confirms_nothing()
    {
        var sender = new RecordingEmailSender();
        using var factory = new ApiFactory(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(), emailSender: sender);
        using var client = factory.CreateClient();
        var (email, _) = await SignUpAsync(client);
        var (userId, token) = ReadLink(Assert.Single(sender.Sent));
        var changed = token[..20] + (token[20] == 'A' ? 'B' : 'A') + token[21..];

        using var wrongToken = await client.PostAsJsonAsync(ConfirmUrl, new { userId, token = changed });
        using var unknownUser = await client.PostAsJsonAsync(ConfirmUrl, new { userId = Guid.NewGuid().ToString(), token });

        foreach (var response in new[] { wrongToken, unknownUser })
        {
            var problem = await ReadProblemAsync(response, HttpStatusCode.BadRequest);
            Assert.Equal(ErrorCodes.ConfirmationLinkInvalid, problem.GetProperty("code").GetString());
        }

        Assert.False(await IsConfirmedAsync(factory, email));
    }

    [Fact]
    public async Task Resend_right_after_sign_up_returns_202_but_sends_no_second_email()
    {
        var sender = new RecordingEmailSender();
        using var factory = new ApiFactory(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(), emailSender: sender);
        using var client = factory.CreateClient();
        var (_, accessToken) = await SignUpAsync(client);

        using var first = await ResendAsync(client, accessToken);
        using var second = await ResendAsync(client, accessToken);

        Assert.Equal(HttpStatusCode.Accepted, first.StatusCode);
        Assert.Equal(HttpStatusCode.Accepted, second.StatusCode);
        // Only the email sent by sign-up: the minute after it counts for resend too.
        Assert.Single(sender.Sent);
    }

    [Fact]
    public async Task Resend_for_a_confirmed_email_returns_202_and_sends_nothing()
    {
        var sender = new RecordingEmailSender();
        using var factory = new ApiFactory(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(), emailSender: sender, settings: ShortResendInterval);
        using var client = factory.CreateClient();
        var (email, accessToken) = await SignUpAsync(client);
        await ConfirmDirectlyAsync(factory, email);
        await Task.Delay(ShortResendDelay);

        using var response = await ResendAsync(client, accessToken);

        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        // Only the email sent by sign-up.
        Assert.Single(sender.Sent);
    }

    [Fact]
    public async Task Resend_for_a_deleted_user_returns_401_unauthorized_and_sends_nothing()
    {
        var sender = new RecordingEmailSender();
        using var factory = new ApiFactory(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(), emailSender: sender, settings: ShortResendInterval);
        using var client = factory.CreateClient();
        var (email, accessToken) = await SignUpAsync(client);
        await DeleteUserAsync(factory, email);
        await Task.Delay(ShortResendDelay);

        using var response = await ResendAsync(client, accessToken);

        // The sessions are deleted with the user, so the access token belongs to none (BUG-025).
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        // Only the email sent by sign-up.
        Assert.Single(sender.Sent);
    }

    [Fact]
    public async Task Resend_when_the_provider_fails_still_returns_202()
    {
        // A 500 only for some users would show that sending failed; the failure is logged instead.
        var sender = new RecordingEmailSender { Failure = new EmailSendException(EmailSendFailure.Unavailable, "smtp down at 10.0.0.5") };
        using var factory = new ApiFactory(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(), emailSender: sender, settings: ShortResendInterval);
        using var client = factory.CreateClient();
        var (_, accessToken) = await SignUpAsync(client);
        await Task.Delay(ShortResendDelay);

        using var response = await ResendAsync(client, accessToken);

        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        Assert.DoesNotContain("10.0.0.5", await response.Content.ReadAsStringAsync(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task Resend_by_link_needs_no_token_and_sends_only_to_the_address_stored_on_the_account()
    {
        var sender = new RecordingEmailSender();
        using var factory = new ApiFactory(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(), emailSender: sender, settings: ShortResendInterval);
        using var signUpClient = factory.CreateClient();
        var (first, _) = await SignUpAsync(signUpClient);
        var (second, _) = await SignUpAsync(signUpClient);
        var (secondUserId, _) = ReadLink(sender.Sent[1]);
        await Task.Delay(ShortResendDelay);
        using var anonymous = factory.CreateClient();

        using var response = await anonymous.PostAsJsonAsync(ResendByLinkUrl, new { userId = secondUserId });

        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        // Both sign-ups sent one email each; the resend added one more, to the user of the link only.
        Assert.Equal([first, second, second], sender.Sent.Select(message => message.To));
        var (userId, token) = ReadLink(sender.Sent[2]);
        using var confirm = await anonymous.PostAsJsonAsync(ConfirmUrl, new { userId, token });
        Assert.Equal(HttpStatusCode.NoContent, confirm.StatusCode);
        Assert.True(await IsConfirmedAsync(factory, second));
        Assert.False(await IsConfirmedAsync(factory, first));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("not-a-guid")]
    public async Task Resend_by_link_with_a_value_that_is_not_a_user_returns_202_and_sends_nothing(string? userId)
    {
        // The same answer as for a real user (D6); no database is needed because nothing is looked up.
        var sender = new RecordingEmailSender();
        using var factory = new ApiFactory(emailSender: sender);
        using var client = factory.CreateClient();

        using var response = await client.PostAsJsonAsync(ResendByLinkUrl, new { userId });

        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        Assert.Empty(sender.Sent);
    }

    [Fact]
    public async Task Resend_by_link_for_an_unknown_user_or_a_confirmed_email_returns_202_and_sends_nothing()
    {
        var sender = new RecordingEmailSender();
        using var factory = new ApiFactory(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(), emailSender: sender, settings: ShortResendInterval);
        using var client = factory.CreateClient();
        var (email, _) = await SignUpAsync(client);
        var (userId, _) = ReadLink(Assert.Single(sender.Sent));
        await ConfirmDirectlyAsync(factory, email);
        await Task.Delay(ShortResendDelay);

        using var unknown = await client.PostAsJsonAsync(ResendByLinkUrl, new { userId = Guid.NewGuid().ToString() });
        using var confirmed = await client.PostAsJsonAsync(ResendByLinkUrl, new { userId });

        Assert.Equal(HttpStatusCode.Accepted, unknown.StatusCode);
        Assert.Equal(HttpStatusCode.Accepted, confirmed.StatusCode);
        // Only the email sent by sign-up.
        Assert.Single(sender.Sent);
    }

    private static HttpClient SignedInClient(ApiFactory factory)
    {
        var token = factory.Services.GetRequiredService<ITokenService>().IssueAccessToken(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid()).Token;
        var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client;
    }

    private static async Task<HttpResponseMessage> ResendAsync(HttpClient client, string accessToken)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, ResendUrl);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        return await client.SendAsync(request);
    }

    private static async Task<(string Email, string AccessToken)> SignUpAsync(HttpClient client)
    {
        var email = UniqueEmail("provider");
        using var response = await client.PostAsJsonAsync(SignUpUrl, new { email, password = StrongPassword });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return (email, json.RootElement.GetProperty("accessToken").GetString()!);
    }

    private static string UniqueEmail(string localPart) => $"{localPart}.{Guid.NewGuid():N}@example.com";

    private static (string UserId, string Token) ReadLink(EmailMessage message)
    {
        var link = new Uri(LinkPattern().Match(message.PlainTextBody).Value);
        Assert.Equal("/verify-email", link.AbsolutePath);

        var query = HttpUtility.ParseQueryString(link.Query);
        return (query["userId"]!, query["token"]!);
    }

    private static async Task<bool> IsConfirmedAsync(ApiFactory factory, string email)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        return (await dbContext.Users.SingleAsync(user => user.Email == email)).EmailConfirmed;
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

    private static async Task<JsonElement> ReadProblemAsync(HttpResponseMessage response, HttpStatusCode expectedStatus)
    {
        Assert.Equal(expectedStatus, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);

        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal((int)expectedStatus, json.RootElement.GetProperty("status").GetInt32());
        return json.RootElement.Clone();
    }

    private static string[] PropertyNames(JsonElement json) =>
        json.EnumerateObject().Select(property => property.Name).Order(StringComparer.Ordinal).ToArray();

    [GeneratedRegex(@"https?://\S+")]
    private static partial Regex LinkPattern();
}