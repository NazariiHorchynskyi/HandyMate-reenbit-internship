using System.Net;
using System.Net.Http.Json;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.RegularExpressions;

using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// QA black-box tests of "We couldn't find an account with that email" on sign-in and forgot-password (1.4-T5, issue #97),
/// written from the handoff, the task card and openapi.json only, through the public HTTP API. Emails are read from
/// <see cref="RecordingEmailSender"/> as serialized JSON, so the tests do not depend on the shape of the email message.
/// The rate limits are checked at their configured values (sign-in 20, forgot-password 10 per IP); each test has its
/// own <see cref="ApiFactory"/>, so the counters do not mix.
/// </summary>
public sealed partial class AccountNotFoundQaTests
{
    private const string SignUpUrl = "/api/auth/sign-up";
    private const string SignInUrl = "/api/auth/sign-in";
    private const string ForgotUrl = "/api/auth/forgot-password";

    private const string Password = "QaRight9Pass";
    private const string WrongPassword = "QaWrong9Pass";

    private const string AccountNotFound = "auth.account_not_found";
    private const string InvalidCredentials = "auth.invalid_credentials";
    private const string RateLimitExceeded = "rate_limit.exceeded";

    private const int SignInLimit = 20;
    private const int ForgotLimit = 10;

    private static readonly TimeSpan EmailWait = TimeSpan.FromSeconds(5);
    private static readonly TimeSpan NoEmailWait = TimeSpan.FromSeconds(2);

    private static readonly JsonSerializerOptions EmailJson = new() { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };

    private static readonly string[] AllowedProblemProperties = ["code", "errors", "status", "title", "type"];

    private static readonly string[] SystemDetailMarkers =
        ["Exception", "   at ", "StackTrace", "Microsoft.", "System.", "ServiceProvider.", "SqlClient", "stack"];

    // ---------- sign-in ----------

    [Fact]
    public async Task SI1_sign_in_with_an_email_with_no_account_returns_400_account_not_found()
    {
        using var factory = await DatabaseFactoryAsync(new RecordingEmailSender());
        using var client = factory.CreateClient();

        using var response = await SignInAsync(client, NewEmail("nf"), Password);

        await AssertAccountNotFoundAsync(response);
    }

    [Fact]
    public async Task SI2_sign_in_with_a_registered_email_and_a_wrong_password_returns_401_invalid_credentials()
    {
        using var factory = await DatabaseFactoryAsync(new RecordingEmailSender());
        using var client = factory.CreateClient();
        var email = await SignUpAsync(client, NewEmail("si"));

        using var response = await SignInAsync(client, email, WrongPassword);

        await AssertInvalidCredentialsAsync(response);
    }

    [Fact]
    public async Task SI3_sign_in_with_the_right_password_returns_200_with_a_session()
    {
        using var factory = await DatabaseFactoryAsync(new RecordingEmailSender());
        using var client = factory.CreateClient();
        var email = await SignUpAsync(client, NewEmail("si"));

        using var response = await SignInAsync(client, email, Password);

        await AssertSessionAsync(response);
    }

    [Fact]
    public async Task SI4_sign_in_with_the_email_in_other_letter_case_and_spaces_around_it_returns_200()
    {
        using var factory = await DatabaseFactoryAsync(new RecordingEmailSender());
        using var client = factory.CreateClient();
        var email = await SignUpAsync(client, NewEmail("si"));

        using var response = await SignInAsync(client, $"  {email.ToUpperInvariant()}  ", Password);

        await AssertSessionAsync(response);
    }

    [Fact]
    public async Task SI5a_sign_in_with_an_empty_email_returns_401_invalid_credentials()
    {
        using var factory = await DatabaseFactoryAsync(new RecordingEmailSender());
        using var client = factory.CreateClient();

        using var response = await SignInAsync(client, string.Empty, Password);

        await AssertInvalidCredentialsAsync(response);
    }

    [Fact]
    public async Task SI5b_sign_in_with_an_invalid_email_returns_400_account_not_found()
    {
        using var factory = await DatabaseFactoryAsync(new RecordingEmailSender());
        using var client = factory.CreateClient();

        using var response = await SignInAsync(client, "not-an-email", Password);

        await AssertAccountNotFoundAsync(response);
    }

    // ---------- forgot-password ----------

    [Fact]
    public async Task FP1_forgot_password_with_an_email_with_no_account_returns_400_and_sends_no_email()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();

        using var response = await ForgotAsync(client, NewEmail("nf"));

        await AssertAccountNotFoundAsync(response);
        await Task.Delay(NoEmailWait);
        Assert.Empty(sender.Sent);
    }

    [Fact]
    public async Task FP2_the_same_email_with_no_account_twice_within_a_minute_returns_400_both_times_and_sends_no_email()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var email = NewEmail("nf");

        using var first = await ForgotAsync(client, email);
        using var second = await ForgotAsync(client, email);

        await AssertAccountNotFoundAsync(first);
        await AssertAccountNotFoundAsync(second);
        await Task.Delay(NoEmailWait);
        Assert.Empty(sender.Sent);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("not-an-email")]
    public async Task FP3_forgot_password_with_an_empty_or_invalid_email_returns_400_account_not_found_and_sends_no_email(string email)
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();

        using var response = await ForgotAsync(client, email);

        await AssertAccountNotFoundAsync(response);
        await Task.Delay(NoEmailWait);
        Assert.Empty(sender.Sent);
    }

    [Fact]
    public async Task FP4_forgot_password_with_a_registered_email_returns_202_and_sends_exactly_one_reset_email()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var email = await SignUpAsync(client, NewEmail("fp"));

        using var response = await ForgotAsync(client, email);

        await AssertAcceptedEmptyAsync(response);
        await WaitForResetEmailsAsync(sender, email, 1);
        await Task.Delay(NoEmailWait);
        Assert.Single(ResetEmails(sender, email));
    }

    [Fact]
    public async Task FP5_a_second_forgot_password_within_a_minute_returns_202_and_sends_no_second_email()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var email = await SignUpAsync(client, NewEmail("fp"));

        using var first = await ForgotAsync(client, email);
        await WaitForResetEmailsAsync(sender, email, 1);
        using var second = await ForgotAsync(client, email);

        await AssertAcceptedEmptyAsync(first);
        await AssertAcceptedEmptyAsync(second);
        await Task.Delay(NoEmailWait);
        Assert.Single(ResetEmails(sender, email));
    }

    [Fact]
    public async Task FP6_forgot_password_with_the_email_in_other_letter_case_and_spaces_sends_the_email_to_the_stored_address()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var email = await SignUpAsync(client, NewEmail("fp"));
        var typed = email.ToUpperInvariant();

        using var response = await ForgotAsync(client, $"  {typed}  ");

        await AssertAcceptedEmptyAsync(response);
        var resetEmail = Assert.Single(await WaitForResetEmailsAsync(sender, email, 1));
        Assert.Contains($"\"{email}\"", resetEmail, StringComparison.Ordinal);
        Assert.DoesNotContain(typed, resetEmail, StringComparison.Ordinal);
    }

    [Fact]
    public async Task FP7_a_look_alike_address_with_long_s_never_gets_an_email()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var id = Guid.NewGuid().ToString("N");
        var stored = await SignUpAsync(client, $"qa.s.{id}@example.com");
        // U+017F LATIN SMALL LETTER LONG S: upper-cases to "S", so it may match the stored address when compared.
        var typed = $"qa.ſ.{id}@example.com";

        using var response = await ForgotAsync(client, typed);

        Assert.True(
            response.StatusCode is HttpStatusCode.Accepted or HttpStatusCode.BadRequest,
            $"Expected 202 or 400, got {(int)response.StatusCode}.");
        await Task.Delay(NoEmailWait);
        var emails = AllSerializedEmails(sender);
        Assert.All(emails, json =>
        {
            Assert.DoesNotContain("ſ", json, StringComparison.Ordinal);
            Assert.DoesNotContain("\\u017F", json, StringComparison.OrdinalIgnoreCase);
            Assert.Contains($"\"{stored}\"", json, StringComparison.Ordinal);
        });
    }

    // ---------- rate limits (each test has its own ApiFactory) ----------

    [Fact]
    public async Task RL1_sign_in_counts_emails_with_no_account_and_returns_429_over_the_limit()
    {
        using var factory = await DatabaseFactoryAsync(new RecordingEmailSender());
        using var client = factory.CreateClient();

        for (var i = 0; i < SignInLimit; i++)
        {
            using var allowed = await SignInAsync(client, NewEmail("nf"), Password);
            Assert.Equal(HttpStatusCode.BadRequest, allowed.StatusCode);
        }

        using var limited = await SignInAsync(client, NewEmail("nf"), Password);

        var problem = await AssertProblemAsync(limited, HttpStatusCode.TooManyRequests);
        Assert.Equal(RateLimitExceeded, problem.GetProperty("code").GetString());
    }

    [Fact]
    public async Task RL2_forgot_password_counts_emails_with_no_account_and_returns_429_over_the_limit()
    {
        using var factory = await DatabaseFactoryAsync(new RecordingEmailSender());
        using var client = factory.CreateClient();

        for (var i = 0; i < ForgotLimit; i++)
        {
            using var allowed = await ForgotAsync(client, NewEmail("nf"));
            Assert.Equal(HttpStatusCode.BadRequest, allowed.StatusCode);
        }

        using var limited = await ForgotAsync(client, NewEmail("nf"));

        var problem = await AssertProblemAsync(limited, HttpStatusCode.TooManyRequests);
        Assert.Equal(RateLimitExceeded, problem.GetProperty("code").GetString());
    }

    // ---------- logs ----------

    [Fact]
    public async Task LOG1_logs_of_sign_in_and_forgot_password_never_contain_the_typed_email_or_the_password()
    {
        var connectionString = await SqlServerTestDatabase.GetConnectionStringAsync();
        string registered;
        // Sign up through a factory of its own, so the recorded logs are only of the requests under test.
        using (var signUpFactory = new ApiFactory(connectionString: connectionString, emailSender: new RecordingEmailSender()))
        using (var signUpClient = signUpFactory.CreateClient())
        {
            registered = await SignUpAsync(signUpClient, NewEmail("log"));
        }

        var unknown = NewEmail("nf");
        var otherCase = $"  {registered.ToUpperInvariant()}  ";
        var sender = new RecordingEmailSender();
        var logs = new RecordingLoggerProvider();
        using var factory = new ApiFactory(
            connectionString: connectionString,
            emailSender: sender,
            configureServices: services => services.AddSingleton<ILoggerProvider>(logs));
        using var client = factory.CreateClient();

        using (var response = await SignInAsync(client, unknown, Password))
        {
            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        }

        using (var response = await SignInAsync(client, registered, WrongPassword))
        {
            Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        }

        using (var response = await SignInAsync(client, registered, Password))
        {
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        }

        using (var response = await SignInAsync(client, otherCase, Password))
        {
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        }

        using (var response = await ForgotAsync(client, unknown))
        {
            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        }

        using (var response = await ForgotAsync(client, otherCase))
        {
            Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        }

        await WaitForResetEmailsAsync(sender, registered, 1);

        var text = logs.Text;
        Assert.False(string.IsNullOrEmpty(text), "No logs were recorded; the check would prove nothing.");
        foreach (var email in new[] { unknown, registered })
        {
            Assert.DoesNotContain(email, text, StringComparison.OrdinalIgnoreCase);
            Assert.DoesNotContain(email.Split('@')[0], text, StringComparison.OrdinalIgnoreCase);
        }

        Assert.DoesNotContain(Password, text, StringComparison.Ordinal);
        Assert.DoesNotContain(WrongPassword, text, StringComparison.Ordinal);
    }

    // ---------- screens (checked by hand in the browser) ----------

    [Fact(Skip = "Manual: on Sign in, an email with no account shows \"We couldn't find an account with that email.\"; the message takes focus and the typed values are kept.")]
    public void M1_sign_in_screen_shows_the_no_account_message()
    {
    }

    [Fact(Skip = "Manual: on Sign in, a registered email with a wrong password shows \"Email or password is incorrect.\"")]
    public void M2_sign_in_screen_shows_the_wrong_password_message()
    {
    }

    [Fact(Skip = "Manual: on Forgot password, an email with no account stays on the form with \"We couldn't find an account with that email.\" and a \"Create an account\" action that opens Sign up.")]
    public void M3_forgot_password_screen_shows_the_no_account_message_and_create_an_account()
    {
    }

    [Fact(Skip = "Manual: on Forgot password, a registered email opens \"Check your email\" with \"We've sent a link to reset your password.\"")]
    public void M4_check_your_email_screen_shows_the_new_text()
    {
    }

    [Fact(Skip = "Manual: the \"Create an account\" action under the message is on Forgot password only; Sign in keeps \"New here? Create an account\" below the form.")]
    public void M5_create_an_account_action_is_on_forgot_password_only()
    {
    }

    // ---------- helpers ----------

    private static async Task<ApiFactory> DatabaseFactoryAsync(RecordingEmailSender sender) =>
        new(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(), emailSender: sender);

    private static string NewEmail(string kind) => $"qa.{kind}.{Guid.NewGuid():N}@example.com";

    private static async Task<string> SignUpAsync(HttpClient client, string email)
    {
        using var response = await client.PostAsJsonAsync(SignUpUrl, new { email, password = Password, timeZoneId = "America/Chicago" });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return email;
    }

    private static Task<HttpResponseMessage> SignInAsync(HttpClient client, string email, string password) =>
        client.PostAsJsonAsync(SignInUrl, new { email, password });

    private static Task<HttpResponseMessage> ForgotAsync(HttpClient client, string email) =>
        client.PostAsJsonAsync(ForgotUrl, new { email });

    private static List<string> AllSerializedEmails(RecordingEmailSender sender) =>
        [.. sender.Sent.Select(message => JsonSerializer.Serialize(message, message.GetType(), EmailJson))];

    private static List<string> ResetEmails(RecordingEmailSender sender, string recipient) =>
        [.. AllSerializedEmails(sender)
            .Where(json => json.Contains($"\"{recipient}\"", StringComparison.OrdinalIgnoreCase) && ResetLinkPattern().IsMatch(json))];

    private static async Task<List<string>> WaitForResetEmailsAsync(RecordingEmailSender sender, string recipient, int count)
    {
        var deadline = DateTime.UtcNow + EmailWait;
        while (ResetEmails(sender, recipient).Count < count && DateTime.UtcNow < deadline)
        {
            await Task.Delay(50);
        }

        var emails = ResetEmails(sender, recipient);
        Assert.True(emails.Count >= count, $"Expected {count} reset email(s) to {recipient}, got {emails.Count}.");
        return emails;
    }

    private static async Task AssertSessionAsync(HttpResponseMessage response)
    {
        var body = await response.Content.ReadAsStringAsync();
        Assert.True(response.StatusCode == HttpStatusCode.OK, $"Expected 200, got {(int)response.StatusCode}: {body}");
        using var json = JsonDocument.Parse(body);
        Assert.False(string.IsNullOrEmpty(json.RootElement.GetProperty("accessToken").GetString()));
        Assert.False(string.IsNullOrEmpty(json.RootElement.GetProperty("refreshToken").GetString()));
    }

    private static async Task AssertAcceptedEmptyAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        Assert.Empty(await response.Content.ReadAsByteArrayAsync());
    }

    private static async Task AssertAccountNotFoundAsync(HttpResponseMessage response)
    {
        var problem = await AssertProblemAsync(response, HttpStatusCode.BadRequest);
        Assert.Equal(AccountNotFound, problem.GetProperty("code").GetString());
        Assert.False(problem.TryGetProperty("errors", out _));
    }

    private static async Task AssertInvalidCredentialsAsync(HttpResponseMessage response)
    {
        var problem = await AssertProblemAsync(response, HttpStatusCode.Unauthorized);
        Assert.Equal(InvalidCredentials, problem.GetProperty("code").GetString());
    }

    /// <summary>A problem body with a code and nothing else; no system details and no email address.</summary>
    private static async Task<JsonElement> AssertProblemAsync(HttpResponseMessage response, HttpStatusCode status)
    {
        var body = await response.Content.ReadAsStringAsync();
        Assert.True(status == response.StatusCode, $"Expected {(int)status}, got {(int)response.StatusCode}: {body}");
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);

        using var json = JsonDocument.Parse(body);
        var root = json.RootElement.Clone();
        Assert.All(root.EnumerateObject(), property => Assert.Contains(property.Name, AllowedProblemProperties));
        Assert.Equal((int)status, root.GetProperty("status").GetInt32());
        Assert.False(string.IsNullOrEmpty(root.GetProperty("code").GetString()));
        foreach (var marker in SystemDetailMarkers)
        {
            Assert.DoesNotContain(marker, body, StringComparison.Ordinal);
        }

        Assert.DoesNotContain("@", body, StringComparison.Ordinal);
        return root;
    }

    [GeneratedRegex(@"https://app\.example\.com/reset-password\?userId=[^&\s""<\\]+&(?:amp;)?token=[^&\s""<\\]+")]
    private static partial Regex ResetLinkPattern();
}