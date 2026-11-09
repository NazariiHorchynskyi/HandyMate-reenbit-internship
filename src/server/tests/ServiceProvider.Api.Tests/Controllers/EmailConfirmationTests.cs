using System.Net;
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
using ServiceProvider.Application.Email;
using ServiceProvider.Infrastructure.Identity;
using ServiceProvider.Infrastructure.Persistence;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary><c>POST /api/auth/confirm-email</c> and <c>POST /api/auth/resend-confirmation</c> (Story 1.2).</summary>
public sealed partial class EmailConfirmationTests
{
    private const string SignUpUrl = "/api/auth/sign-up";
    private const string ConfirmUrl = "/api/auth/confirm-email";
    private const string ResendUrl = "/api/auth/resend-confirmation";
    private const string StrongPassword = "Password1";

    // A short interval between emails to one address, so a test can resend without waiting a minute.
    private static readonly Dictionary<string, string?> ShortResendInterval = new()
    {
        ["EmailConfirmation:ResendInterval"] = "00:00:00.100",
    };

    private static readonly TimeSpan ShortResendDelay = TimeSpan.FromMilliseconds(300);

    [Theory]
    [InlineData(ConfirmUrl)]
    [InlineData(ResendUrl)]
    public async Task Unreadable_body_returns_validation_failed_without_parser_details(string url)
    {
        using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        using var content = new StringContent("{\"email\":", Encoding.UTF8, "application/json");

        using var response = await client.PostAsync(url, content);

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
        using var factory = new ApiFactory();
        using var client = factory.CreateClient();

        using var response = await client.PostAsJsonAsync(ConfirmUrl, new { userId, token });

        var problem = await ReadProblemAsync(response, HttpStatusCode.BadRequest);
        Assert.Equal(["code", "status", "title", "type"], PropertyNames(problem));
        Assert.Equal(ErrorCodes.ConfirmationLinkInvalid, problem.GetProperty("code").GetString());
    }

    [Fact]
    public async Task Confirm_with_missing_values_returns_the_confirmation_link_invalid_code()
    {
        using var factory = new ApiFactory();
        using var client = factory.CreateClient();

        using var response = await client.PostAsJsonAsync(ConfirmUrl, new { });

        var problem = await ReadProblemAsync(response, HttpStatusCode.BadRequest);
        Assert.Equal(ErrorCodes.ConfirmationLinkInvalid, problem.GetProperty("code").GetString());
    }

    [Theory]
    [InlineData("not-an-email")]
    [InlineData("")]
    public async Task Resend_with_an_invalid_email_returns_202_and_sends_nothing(string email)
    {
        var sender = new RecordingEmailSender();
        using var factory = new ApiFactory(emailSender: sender);
        using var client = factory.CreateClient();

        using var response = await client.PostAsJsonAsync(ResendUrl, new { email });

        // The same answer as for a registered email (D6), so the response cannot be used to check addresses.
        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        Assert.Empty(sender.Sent);
    }

    [Fact]
    public async Task Resend_without_a_body_value_returns_202()
    {
        using var factory = new ApiFactory();
        using var client = factory.CreateClient();

        using var response = await client.PostAsJsonAsync(ResendUrl, new { });

        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
    }

    [Fact]
    public async Task Resend_over_the_limit_returns_429_rate_limit_exceeded()
    {
        using var factory = new ApiFactory(settings: new Dictionary<string, string?>
        {
            ["RateLimiting:ResendConfirmation:PermitLimit"] = "2",
            ["RateLimiting:ResendConfirmation:Window"] = "00:15:00",
        });
        using var client = factory.CreateClient();

        for (var attempt = 0; attempt < 2; attempt++)
        {
            using var allowed = await client.PostAsJsonAsync(ResendUrl, new { email = "not-an-email" });
            Assert.Equal(HttpStatusCode.Accepted, allowed.StatusCode);
        }

        using var response = await client.PostAsJsonAsync(ResendUrl, new { email = "not-an-email" });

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
        using var factory = new ApiFactory(settings: new Dictionary<string, string?>
        {
            ["RateLimiting:ResendConfirmation:PermitLimit"] = "1",
            ["RateLimiting:ConfirmEmail:PermitLimit"] = "1",
            ["RateLimiting:SignUp:PermitLimit"] = "1",
        });
        using var client = factory.CreateClient();

        using var resend = await client.PostAsJsonAsync(ResendUrl, new { email = "not-an-email" });
        using var confirm = await client.PostAsJsonAsync(ConfirmUrl, new { userId = "x", token = "y" });
        using var signUp = await client.PostAsJsonAsync(SignUpUrl, new { email = "not-an-email", password = "weak" });

        Assert.Equal(HttpStatusCode.Accepted, resend.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, confirm.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, signUp.StatusCode);
    }

    [Fact]
    public async Task Both_endpoints_are_in_the_openapi_document()
    {
        using var factory = new ApiFactory("Development");
        using var client = factory.CreateClient();

        var document = await client.GetStringAsync(new Uri("/openapi/v1.json", UriKind.Relative), CancellationToken.None);

        Assert.Contains("\"/api/auth/confirm-email\"", document, StringComparison.Ordinal);
        Assert.Contains("\"/api/auth/resend-confirmation\"", document, StringComparison.Ordinal);
        Assert.Contains(ErrorCodes.ConfirmationLinkInvalid, document, StringComparison.Ordinal);
    }

    [RequiresDatabaseFact]
    public async Task Sign_up_sends_the_link_and_following_it_confirms_the_email()
    {
        var sender = new RecordingEmailSender();
        using var factory = new ApiFactory(connectionString: RequiresDatabaseFactAttribute.ConnectionString, emailSender: sender);
        using var client = factory.CreateClient();

        var email = await SignUpAsync(client);

        var message = Assert.Single(sender.Sent);
        Assert.Equal(email, message.To);
        Assert.False(await IsConfirmedAsync(factory, email));
        var (userId, token) = ReadLink(message);

        using var confirm = await client.PostAsJsonAsync(ConfirmUrl, new { userId, token });

        Assert.Equal(HttpStatusCode.NoContent, confirm.StatusCode);
        Assert.True(await IsConfirmedAsync(factory, email));
    }

    [RequiresDatabaseFact]
    public async Task Sign_up_with_a_taken_email_sends_no_second_link()
    {
        // D6: mailing the owner of a taken address would show that it is registered.
        var sender = new RecordingEmailSender();
        using var factory = new ApiFactory(connectionString: RequiresDatabaseFactAttribute.ConnectionString, emailSender: sender);
        using var client = factory.CreateClient();
        var email = await SignUpAsync(client);

        using var again = await client.PostAsJsonAsync(SignUpUrl, new { email, password = StrongPassword });

        var problem = await ReadProblemAsync(again, HttpStatusCode.BadRequest);
        Assert.Equal(ErrorCodes.SignUpFailed, problem.GetProperty("code").GetString());
        Assert.Single(sender.Sent);
    }

    [RequiresDatabaseFact]
    public async Task Sign_up_still_succeeds_when_the_email_provider_fails()
    {
        // The account is saved before the send; the user can ask for a new link later.
        var sender = new RecordingEmailSender { Failure = new EmailSendException(EmailSendFailure.Unavailable, "smtp down at 10.0.0.5") };
        using var factory = new ApiFactory(connectionString: RequiresDatabaseFactAttribute.ConnectionString, emailSender: sender);
        using var client = factory.CreateClient();
        var email = UniqueEmail("provider");

        using var response = await client.PostAsJsonAsync(SignUpUrl, new { email, password = StrongPassword });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.DoesNotContain("10.0.0.5", await response.Content.ReadAsStringAsync(), StringComparison.Ordinal);
        Assert.False(await IsConfirmedAsync(factory, email));
    }

    [RequiresDatabaseFact]
    public async Task Resend_after_the_interval_sends_a_new_link_that_confirms_the_email()
    {
        var sender = new RecordingEmailSender();
        using var factory = new ApiFactory(connectionString: RequiresDatabaseFactAttribute.ConnectionString, emailSender: sender, settings: ShortResendInterval);
        using var client = factory.CreateClient();
        var email = await SignUpAsync(client);
        await Task.Delay(ShortResendDelay);

        using var resend = await client.PostAsJsonAsync(ResendUrl, new { email });

        Assert.Equal(HttpStatusCode.Accepted, resend.StatusCode);
        Assert.Equal(2, sender.Sent.Count);
        var (userId, token) = ReadLink(sender.Sent[1]);
        using var confirm = await client.PostAsJsonAsync(ConfirmUrl, new { userId, token });
        Assert.Equal(HttpStatusCode.NoContent, confirm.StatusCode);
        Assert.True(await IsConfirmedAsync(factory, email));
    }

    [RequiresDatabaseFact]
    public async Task Resend_cancels_the_older_link()
    {
        var sender = new RecordingEmailSender();
        using var factory = new ApiFactory(connectionString: RequiresDatabaseFactAttribute.ConnectionString, emailSender: sender, settings: ShortResendInterval);
        using var client = factory.CreateClient();
        var email = await SignUpAsync(client);
        var (userId, firstToken) = ReadLink(Assert.Single(sender.Sent));
        await Task.Delay(ShortResendDelay);
        using var resend = await client.PostAsJsonAsync(ResendUrl, new { email });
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

    [RequiresDatabaseFact]
    public async Task A_token_that_cannot_be_read_returns_the_same_generic_400_and_nothing_about_keys()
    {
        // Stands for a link signed with a lost key ring: the token cannot be decrypted at all.
        var sender = new RecordingEmailSender();
        using var factory = new ApiFactory(connectionString: RequiresDatabaseFactAttribute.ConnectionString, emailSender: sender);
        using var client = factory.CreateClient();
        var email = await SignUpAsync(client);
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

    [RequiresDatabaseFact]
    public async Task Confirming_twice_returns_204_both_times()
    {
        var sender = new RecordingEmailSender();
        using var factory = new ApiFactory(connectionString: RequiresDatabaseFactAttribute.ConnectionString, emailSender: sender);
        using var client = factory.CreateClient();
        await SignUpAsync(client);
        var (userId, token) = ReadLink(Assert.Single(sender.Sent));

        using var first = await client.PostAsJsonAsync(ConfirmUrl, new { userId, token });
        using var second = await client.PostAsJsonAsync(ConfirmUrl, new { userId, token });

        Assert.Equal(HttpStatusCode.NoContent, first.StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, second.StatusCode);
    }

    [RequiresDatabaseFact]
    public async Task Changed_token_or_unknown_user_returns_the_confirmation_link_invalid_code_and_confirms_nothing()
    {
        var sender = new RecordingEmailSender();
        using var factory = new ApiFactory(connectionString: RequiresDatabaseFactAttribute.ConnectionString, emailSender: sender);
        using var client = factory.CreateClient();
        var email = await SignUpAsync(client);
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

    [RequiresDatabaseFact]
    public async Task Resend_right_after_sign_up_returns_202_but_sends_no_second_email()
    {
        var sender = new RecordingEmailSender();
        using var factory = new ApiFactory(connectionString: RequiresDatabaseFactAttribute.ConnectionString, emailSender: sender);
        using var client = factory.CreateClient();
        var email = await SignUpAsync(client);

        using var first = await client.PostAsJsonAsync(ResendUrl, new { email });
        using var second = await client.PostAsJsonAsync(ResendUrl, new { email = email.ToUpperInvariant() });

        Assert.Equal(HttpStatusCode.Accepted, first.StatusCode);
        Assert.Equal(HttpStatusCode.Accepted, second.StatusCode);
        // Only the email sent by sign-up: the minute after it counts for resend too, whatever the letter case.
        Assert.Single(sender.Sent);
    }

    [RequiresDatabaseFact]
    public async Task Resend_looks_the_same_for_a_registered_and_an_unknown_email()
    {
        var sender = new RecordingEmailSender();
        using var factory = new ApiFactory(connectionString: RequiresDatabaseFactAttribute.ConnectionString, emailSender: sender, settings: ShortResendInterval);
        using var client = factory.CreateClient();
        var registered = await SignUpAsync(client);
        await Task.Delay(ShortResendDelay);

        using var forRegistered = await client.PostAsJsonAsync(ResendUrl, new { email = registered });
        using var forUnknown = await client.PostAsJsonAsync(ResendUrl, new { email = UniqueEmail("unknown") });

        Assert.Equal(forRegistered.StatusCode, forUnknown.StatusCode);
        Assert.Equal(await forRegistered.Content.ReadAsStringAsync(), await forUnknown.Content.ReadAsStringAsync());
        Assert.Equal(forRegistered.Headers.Select(h => h.Key).Order(), forUnknown.Headers.Select(h => h.Key).Order());
        // Sign-up's email and the resent one, both to the registered address; nothing to the unknown one.
        Assert.Equal([registered, registered], sender.Sent.Select(message => message.To));
    }

    [RequiresDatabaseFact]
    public async Task Resend_for_a_confirmed_email_returns_202_and_sends_nothing()
    {
        var sender = new RecordingEmailSender();
        using var factory = new ApiFactory(connectionString: RequiresDatabaseFactAttribute.ConnectionString, emailSender: sender, settings: ShortResendInterval);
        using var client = factory.CreateClient();
        var email = await SignUpAsync(client);
        await ConfirmDirectlyAsync(factory, email);
        await Task.Delay(ShortResendDelay);

        using var response = await client.PostAsJsonAsync(ResendUrl, new { email });

        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        // Only the email sent by sign-up.
        Assert.Single(sender.Sent);
    }

    [RequiresDatabaseFact]
    public async Task Resend_when_the_provider_fails_still_returns_202()
    {
        // A 500 only for registered emails would show which emails are registered.
        var sender = new RecordingEmailSender { Failure = new EmailSendException(EmailSendFailure.Unavailable, "smtp down at 10.0.0.5") };
        using var factory = new ApiFactory(connectionString: RequiresDatabaseFactAttribute.ConnectionString, emailSender: sender, settings: ShortResendInterval);
        using var client = factory.CreateClient();
        var email = await SignUpAsync(client);
        await Task.Delay(ShortResendDelay);

        using var response = await client.PostAsJsonAsync(ResendUrl, new { email });

        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        Assert.DoesNotContain("10.0.0.5", await response.Content.ReadAsStringAsync(), StringComparison.Ordinal);
    }

    private static async Task<string> SignUpAsync(HttpClient client)
    {
        var email = UniqueEmail("provider");
        using var response = await client.PostAsJsonAsync(SignUpUrl, new { email, password = StrongPassword });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return email;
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