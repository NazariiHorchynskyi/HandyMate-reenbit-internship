using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Web;

using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Application.Email;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// <c>POST /api/auth/forgot-password</c>, <c>POST /api/auth/reset-password/check</c> and <c>POST /api/auth/reset-password</c>
/// (Story 1.4, 1.4-T1). The database tests run on the test SQL Server container (<see cref="SqlServerTestDatabase"/>).
/// </summary>
public sealed partial class PasswordResetTests
{
    private const string SignUpUrl = "/api/auth/sign-up";
    private const string SignInUrl = "/api/auth/sign-in";
    private const string RefreshUrl = "/api/auth/refresh";
    private const string ForgotUrl = "/api/auth/forgot-password";
    private const string CheckUrl = "/api/auth/reset-password/check";
    private const string ResetUrl = "/api/auth/reset-password";
    private const string MeUrl = "/api/me";
    private const string Password = "Password1";
    private const string NewPassword = "NewPassword2";

    private static readonly TimeSpan EmailTimeout = TimeSpan.FromSeconds(10);

    // A short interval between reset emails to one address, so a test can request twice without waiting a minute.
    private static readonly Dictionary<string, string?> ShortResendInterval = new()
    {
        ["PasswordReset:ResendInterval"] = "00:00:00.100",
    };

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("not-an-email")]
    public async Task Forgot_password_with_an_invalid_email_returns_account_not_found_and_sends_nothing_without_a_database(string? email)
    {
        var sender = new RecordingEmailSender();
        using var factory = new ApiFactory(emailSender: sender);
        using var client = factory.CreateClient();

        using var response = await client.PostAsJsonAsync(ForgotUrl, new { email });

        await AssertProblemAsync(response, ErrorCodes.AccountNotFound);
        Assert.Empty(sender.Sent);
    }

    [Theory]
    [InlineData(null, null)]
    [InlineData("not-a-guid", "token")]
    [InlineData("00000000-0000-0000-0000-000000000000", "token")]
    [InlineData("0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4d", "")]
    public async Task Malformed_link_returns_reset_link_invalid_on_check_and_reset_without_a_database(string? userId, string? token)
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();

        using var check = await client.PostAsJsonAsync(CheckUrl, new { userId, token });
        using var reset = await client.PostAsJsonAsync(ResetUrl, new { userId, token, newPassword = NewPassword });

        await AssertProblemAsync(check, ErrorCodes.ResetLinkInvalid);
        await AssertProblemAsync(reset, ErrorCodes.ResetLinkInvalid);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("short1A")]
    [InlineData("nocapital1")]
    public async Task Weak_password_returns_validation_failed_on_new_password_without_a_database(string? newPassword)
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();

        using var response = await client.PostAsJsonAsync(
            ResetUrl, new { userId = Guid.NewGuid().ToString(), token = "token", newPassword });

        var problem = await AssertProblemAsync(response, ErrorCodes.ValidationFailed);
        var error = Assert.Single(problem.GetProperty("errors").EnumerateArray());
        Assert.Equal("newPassword", error.GetProperty("field").GetString());
        Assert.Equal(ErrorCodes.PasswordTooWeak, error.GetProperty("code").GetString());
    }

    [Fact]
    public async Task Forgot_password_over_the_limit_returns_429()
    {
        using var factory = new ApiFactory(settings: new Dictionary<string, string?>
        {
            ["RateLimiting:ForgotPassword:PermitLimit"] = "2",
        });
        using var client = factory.CreateClient();

        for (var attempt = 0; attempt < 2; attempt++)
        {
            using var allowed = await client.PostAsJsonAsync(ForgotUrl, new { email = "x" });
            Assert.Equal(HttpStatusCode.BadRequest, allowed.StatusCode);
        }

        using var response = await client.PostAsJsonAsync(ForgotUrl, new { email = "x" });

        await AssertProblemAsync(response, ErrorCodes.RateLimitExceeded, HttpStatusCode.TooManyRequests);
        Assert.NotNull(response.Headers.RetryAfter?.Delta);
    }

    [Fact]
    public async Task Check_and_reset_share_one_limit_that_is_separate_from_forgot_password()
    {
        using var factory = new ApiFactory(settings: new Dictionary<string, string?>
        {
            ["RateLimiting:ResetPassword:PermitLimit"] = "2",
            ["RateLimiting:ForgotPassword:PermitLimit"] = "1",
        });
        using var client = factory.CreateClient();

        using var check = await client.PostAsJsonAsync(CheckUrl, new { userId = "x", token = "y" });
        using var reset = await client.PostAsJsonAsync(ResetUrl, new { userId = "x", token = "y", newPassword = NewPassword });
        using var overLimit = await client.PostAsJsonAsync(CheckUrl, new { userId = "x", token = "y" });
        using var forgot = await client.PostAsJsonAsync(ForgotUrl, new { email = "x" });

        Assert.Equal(HttpStatusCode.BadRequest, check.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, reset.StatusCode);
        Assert.Equal(HttpStatusCode.TooManyRequests, overLimit.StatusCode);
        // Not 429: its own counter. "x" has no account, so the answer is 400.
        Assert.Equal(HttpStatusCode.BadRequest, forgot.StatusCode);
    }

    [Fact]
    public async Task The_three_endpoints_are_in_the_openapi_document()
    {
        using var factory = new ApiFactory("Development");
        using var client = factory.CreateClient();

        var document = await client.GetStringAsync(new Uri("/openapi/v1.json", UriKind.Relative), CancellationToken.None);

        Assert.Contains("\"/api/auth/forgot-password\"", document, StringComparison.Ordinal);
        Assert.Contains("\"/api/auth/reset-password/check\"", document, StringComparison.Ordinal);
        Assert.Contains("\"/api/auth/reset-password\"", document, StringComparison.Ordinal);
        Assert.Contains(ErrorCodes.ResetLinkInvalid, document, StringComparison.Ordinal);
        Assert.Contains(ErrorCodes.AccountNotFound, document, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Unknown_email_gets_account_not_found_and_only_the_known_one_gets_202_and_an_email()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var (email, _) = await SignUpAsync(client);
        var unknownEmail = UniqueEmail();

        // Twice: the per-address limit does not apply to an unknown email, so both get the same answer.
        using var unknown = await client.PostAsJsonAsync(ForgotUrl, new { email = unknownEmail });
        using var unknownAgain = await client.PostAsJsonAsync(ForgotUrl, new { email = unknownEmail });
        using var known = await client.PostAsJsonAsync(ForgotUrl, new { email });

        await AssertProblemAsync(unknown, ErrorCodes.AccountNotFound);
        await AssertProblemAsync(unknownAgain, ErrorCodes.AccountNotFound);
        Assert.Equal(HttpStatusCode.Accepted, known.StatusCode);
        Assert.Empty(await known.Content.ReadAsByteArrayAsync());
        // The queue is sent in order: an email for the unknown address would show up before this one.
        var message = await WaitForResetEmailAsync(sender, 1);
        Assert.Equal(email, message.To);
        Assert.Single(ResetEmails(sender));
    }

    [Fact]
    public async Task Look_alike_of_a_registered_email_sends_the_link_only_to_the_registered_address()
    {
        // The long s (U+017F) upper-cases to "S": Identity's normalizer matches the look-alike to the account, so the
        // link must go to the stored address, never to the typed (attacker's) one.
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var localPart = $"reset.{Guid.NewGuid():N}";
        var email = $"{localPart}@site.com";
        using (var signUp = await client.PostAsJsonAsync(SignUpUrl, new { email, password = Password }))
        {
            Assert.Equal(HttpStatusCode.Created, signUp.StatusCode);
        }

        var lookAlike = $"{localPart}@\u017Fite.com";
        using var response = await client.PostAsJsonAsync(ForgotUrl, new { email = lookAlike });

        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        var message = await WaitForResetEmailAsync(sender, 1);
        Assert.Equal(email, message.To);

        var query = HttpUtility.ParseQueryString(new Uri(LinkPattern().Match(message.PlainTextBody).Value).Query);
        using var reset = await client.PostAsJsonAsync(
            ResetUrl, new { userId = query["userId"], token = query["token"], newPassword = NewPassword });
        Assert.Equal(HttpStatusCode.OK, reset.StatusCode);

        var notice = await WaitForChangedEmailAsync(sender, 1);
        Assert.Equal(email, notice.To);
        Assert.DoesNotContain(sender.Sent, sent => sent.To == lookAlike);
    }

    [Fact]
    public async Task Reset_signs_in_ends_other_sessions_and_only_the_new_password_works()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var (email, signUpSession) = await SignUpAsync(client);
        var otherDevice = await SignInAsync(client, email, Password);
        var (userId, token) = await RequestLinkAsync(client, sender, email, 1);

        using var check = await client.PostAsJsonAsync(CheckUrl, new { userId, token });
        Assert.Equal(HttpStatusCode.NoContent, check.StatusCode);

        using var reset = await client.PostAsJsonAsync(ResetUrl, new { userId, token, newPassword = NewPassword });

        Assert.Equal(HttpStatusCode.OK, reset.StatusCode);
        Assert.True(reset.Headers.CacheControl?.NoStore);
        var session = (await reset.Content.ReadFromJsonAsync<Session>())!;

        // Old password fails, new one works.
        using var oldPassword = await client.PostAsJsonAsync(SignInUrl, new { email, password = Password });
        await AssertProblemAsync(oldPassword, ErrorCodes.InvalidCredentials, HttpStatusCode.Unauthorized);
        using var newPassword = await client.PostAsJsonAsync(SignInUrl, new { email, password = NewPassword });
        Assert.Equal(HttpStatusCode.OK, newPassword.StatusCode);

        // Every refresh token from before the reset is rejected; the new session's token works.
        foreach (var old in new[] { signUpSession, otherDevice })
        {
            using var refresh = await client.PostAsJsonAsync(RefreshUrl, new { refreshToken = old.RefreshToken });
            await AssertProblemAsync(refresh, ErrorCodes.RefreshTokenInvalid, HttpStatusCode.Unauthorized);
        }

        using var refreshNew = await client.PostAsJsonAsync(RefreshUrl, new { refreshToken = session.RefreshToken });
        Assert.Equal(HttpStatusCode.OK, refreshNew.StatusCode);
    }

    [Fact]
    public async Task Reset_confirms_an_unconfirmed_email()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var (email, signUpSession) = await SignUpAsync(client);
        Assert.False(await IsEmailVerifiedAsync(client, signUpSession.AccessToken));
        var (userId, token) = await RequestLinkAsync(client, sender, email, 1);

        using var reset = await client.PostAsJsonAsync(ResetUrl, new { userId, token, newPassword = NewPassword });
        var session = (await reset.Content.ReadFromJsonAsync<Session>())!;

        Assert.True(await IsEmailVerifiedAsync(client, session.AccessToken));
    }

    [Fact]
    public async Task Used_link_and_an_older_unused_link_return_reset_link_invalid()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender, ShortResendInterval);
        using var client = factory.CreateClient();
        var (email, _) = await SignUpAsync(client);
        var older = await RequestLinkAsync(client, sender, email, 1);
        await Task.Delay(TimeSpan.FromMilliseconds(300));
        var used = await RequestLinkAsync(client, sender, email, 2);

        // Before the reset both links work (decision 2).
        using (var olderCheck = await client.PostAsJsonAsync(CheckUrl, new { userId = older.UserId, token = older.Token }))
        {
            Assert.Equal(HttpStatusCode.NoContent, olderCheck.StatusCode);
        }

        using var reset = await client.PostAsJsonAsync(ResetUrl, new { userId = used.UserId, token = used.Token, newPassword = NewPassword });
        Assert.Equal(HttpStatusCode.OK, reset.StatusCode);

        foreach (var (userId, token) in new[] { used, older })
        {
            using var check = await client.PostAsJsonAsync(CheckUrl, new { userId, token });
            using var again = await client.PostAsJsonAsync(ResetUrl, new { userId, token, newPassword = "Another3Password" });
            await AssertProblemAsync(check, ErrorCodes.ResetLinkInvalid);
            await AssertProblemAsync(again, ErrorCodes.ResetLinkInvalid);
        }
    }

    [Fact]
    public async Task Changed_token_returns_reset_link_invalid_and_the_password_stays()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var (email, _) = await SignUpAsync(client);
        var (userId, token) = await RequestLinkAsync(client, sender, email, 1);
        var changed = token[..20] + (token[20] == 'A' ? 'B' : 'A') + token[21..];

        using var check = await client.PostAsJsonAsync(CheckUrl, new { userId, token = changed });
        using var reset = await client.PostAsJsonAsync(ResetUrl, new { userId, token = changed, newPassword = NewPassword });
        using var unknownUser = await client.PostAsJsonAsync(ResetUrl, new { userId = Guid.NewGuid().ToString(), token, newPassword = NewPassword });

        await AssertProblemAsync(check, ErrorCodes.ResetLinkInvalid);
        await AssertProblemAsync(reset, ErrorCodes.ResetLinkInvalid);
        await AssertProblemAsync(unknownUser, ErrorCodes.ResetLinkInvalid);
        using var signIn = await client.PostAsJsonAsync(SignInUrl, new { email, password = Password });
        Assert.Equal(HttpStatusCode.OK, signIn.StatusCode);
    }

    [Fact]
    public async Task Second_request_within_a_minute_returns_the_same_202_but_sends_no_second_email()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var (email, _) = await SignUpAsync(client);

        using var first = await client.PostAsJsonAsync(ForgotUrl, new { email });
        using var second = await client.PostAsJsonAsync(ForgotUrl, new { email = email.ToUpperInvariant() });

        Assert.Equal(HttpStatusCode.Accepted, first.StatusCode);
        Assert.Equal(HttpStatusCode.Accepted, second.StatusCode);
        Assert.Equal(await first.Content.ReadAsStringAsync(), await second.Content.ReadAsStringAsync());
        await WaitForResetEmailAsync(sender, 1);
        await Task.Delay(TimeSpan.FromMilliseconds(300));
        Assert.Single(ResetEmails(sender));
    }

    [Fact]
    public async Task Failed_send_still_returns_202_and_is_logged_without_the_address()
    {
        var logs = new RecordingLoggerProvider();
        var sender = new RecordingEmailSender { Failure = new EmailSendException(EmailSendFailure.Unavailable, "smtp down at 10.0.0.5") };
        using var factory = await DatabaseFactoryAsync(sender, logs: logs);
        using var client = factory.CreateClient();
        var (email, _) = await SignUpAsync(client);

        using var response = await client.PostAsJsonAsync(ForgotUrl, new { email });

        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        var deadline = DateTime.UtcNow + EmailTimeout;
        while (!logs.Text.Contains($"Email \"{PasswordResetEmail.Subject}\" could not be sent", StringComparison.Ordinal))
        {
            Assert.True(DateTime.UtcNow < deadline, "Expected the failed send to be logged.");
            await Task.Delay(20);
        }

        Assert.DoesNotContain(email, logs.Text, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task Reset_sends_the_reset_link_and_then_the_changed_email_to_the_stored_address()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var (email, _) = await SignUpAsync(client);
        var (userId, token) = await RequestLinkAsync(client, sender, email, 1);

        using var reset = await client.PostAsJsonAsync(ResetUrl, new { userId, token, newPassword = NewPassword });

        Assert.Equal(HttpStatusCode.OK, reset.StatusCode);
        var notice = await WaitForChangedEmailAsync(sender, 1);
        Assert.Equal(email, notice.To);
        Assert.Equal(
            [PasswordResetEmail.Subject, PasswordChangedEmail.Subject],
            sender.Sent.Where(message => message.To == email && message.Subject != ConfirmationEmail.Subject).Select(message => message.Subject));

        // The Forgot password page, with no token.
        var link = new Uri(LinkPattern().Match(notice.PlainTextBody).Value);
        Assert.Equal("https://app.example.com/reset-password", link.AbsoluteUri);
        Assert.DoesNotContain(token, notice.PlainTextBody, StringComparison.Ordinal);
        Assert.DoesNotContain(HttpUtility.UrlEncode(token), notice.HtmlBody, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Failed_resets_send_no_changed_email()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender, ShortResendInterval);
        using var client = factory.CreateClient();
        var (email, _) = await SignUpAsync(client);
        var (userId, token) = await RequestLinkAsync(client, sender, email, 1);

        using (var weak = await client.PostAsJsonAsync(ResetUrl, new { userId, token, newPassword = "weakpassword" }))
        {
            await AssertProblemAsync(weak, ErrorCodes.ValidationFailed);
        }

        using (var wrongToken = await client.PostAsJsonAsync(ResetUrl, new { userId, token = token + "x", newPassword = NewPassword }))
        {
            await AssertProblemAsync(wrongToken, ErrorCodes.ResetLinkInvalid);
        }

        using (var reset = await client.PostAsJsonAsync(ResetUrl, new { userId, token, newPassword = NewPassword }))
        {
            Assert.Equal(HttpStatusCode.OK, reset.StatusCode);
        }

        using (var used = await client.PostAsJsonAsync(ResetUrl, new { userId, token, newPassword = "Another3Password" }))
        {
            await AssertProblemAsync(used, ErrorCodes.ResetLinkInvalid);
        }

        // The queue is sent in order: a notice queued by any failed reset would be sent before this second reset
        // email, so once it arrives, every notice has arrived. The delay is past the 100 ms interval between emails.
        await Task.Delay(TimeSpan.FromMilliseconds(200));
        await RequestLinkAsync(client, sender, email, 2);
        Assert.Single(sender.Sent, message => message.Subject == PasswordChangedEmail.Subject);
    }

    [Fact]
    public async Task Logs_contain_no_email_token_link_or_password()
    {
        var logs = new RecordingLoggerProvider();
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender, logs: logs);
        using var client = factory.CreateClient();
        var (email, _) = await SignUpAsync(client);
        var (userId, token) = await RequestLinkAsync(client, sender, email, 1);
        var link = ResetEmails(sender)[0];

        using var check = await client.PostAsJsonAsync(CheckUrl, new { userId, token });
        using var weak = await client.PostAsJsonAsync(ResetUrl, new { userId, token, newPassword = "weakpassword" });
        using var reset = await client.PostAsJsonAsync(ResetUrl, new { userId, token, newPassword = NewPassword });
        using var used = await client.PostAsJsonAsync(ResetUrl, new { userId, token, newPassword = "Another3Password" });
        Assert.Equal(HttpStatusCode.OK, reset.StatusCode);

        var text = logs.Text;
        Assert.NotEmpty(text);
        Assert.DoesNotContain(email, text, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain(token, text, StringComparison.Ordinal);
        Assert.DoesNotContain(HttpUtility.UrlEncode(token), text, StringComparison.Ordinal);
        Assert.DoesNotContain(LinkPattern().Match(link.PlainTextBody).Value, text, StringComparison.Ordinal);
        Assert.DoesNotContain("weakpassword", text, StringComparison.Ordinal);
        Assert.DoesNotContain(NewPassword, text, StringComparison.Ordinal);
        Assert.DoesNotContain("Another3Password", text, StringComparison.Ordinal);
    }

    private static async Task<ApiFactory> DatabaseFactoryAsync(
        RecordingEmailSender sender,
        IReadOnlyDictionary<string, string?>? settings = null,
        RecordingLoggerProvider? logs = null) =>
        new(
            connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(),
            settings: settings,
            emailSender: sender,
            configureServices: logs is null
                ? null
                : services =>
                {
                    services.AddSingleton<ILoggerProvider>(logs);
                    services.Configure<LoggerFilterOptions>(options => options.MinLevel = LogLevel.Debug);
                });

    private static string UniqueEmail() => $"reset.{Guid.NewGuid():N}@example.com";

    private static async Task<(string Email, Session Session)> SignUpAsync(HttpClient client)
    {
        var email = UniqueEmail();
        using var response = await client.PostAsJsonAsync(SignUpUrl, new { email, password = Password });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (email, (await response.Content.ReadFromJsonAsync<Session>())!);
    }

    private static async Task<Session> SignInAsync(HttpClient client, string email, string password)
    {
        using var response = await client.PostAsJsonAsync(SignInUrl, new { email, password });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<Session>())!;
    }

    /// <summary>Requests a reset link and reads it from the <paramref name="count"/>-th reset email.</summary>
    private static async Task<(string UserId, string Token)> RequestLinkAsync(
        HttpClient client, RecordingEmailSender sender, string email, int count)
    {
        using var response = await client.PostAsJsonAsync(ForgotUrl, new { email });
        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);

        var message = await WaitForResetEmailAsync(sender, count);
        Assert.Equal(email, message.To);

        var link = new Uri(LinkPattern().Match(message.PlainTextBody).Value);
        Assert.Equal("/reset-password", link.AbsolutePath);
        var query = HttpUtility.ParseQueryString(link.Query);
        return (query["userId"]!, query["token"]!);
    }

    /// <summary>The notice is sent in the background: waits until the <paramref name="count"/>-th one was sent.</summary>
    private static async Task<EmailMessage> WaitForChangedEmailAsync(RecordingEmailSender sender, int count)
    {
        var deadline = DateTime.UtcNow + EmailTimeout;
        while (ChangedEmails(sender).Length < count)
        {
            Assert.True(DateTime.UtcNow < deadline, $"Expected {count} password changed emails.");
            await Task.Delay(20);
        }

        return ChangedEmails(sender)[count - 1];
    }

    private static EmailMessage[] ChangedEmails(RecordingEmailSender sender) =>
        sender.Sent.Where(message => message.Subject == PasswordChangedEmail.Subject).ToArray();

    private static EmailMessage[] ResetEmails(RecordingEmailSender sender) =>
        sender.Sent.Where(message => message.Subject == PasswordResetEmail.Subject).ToArray();

    /// <summary>The email is sent in the background: waits until the <paramref name="count"/>-th reset email was sent.</summary>
    private static async Task<EmailMessage> WaitForResetEmailAsync(RecordingEmailSender sender, int count)
    {
        var deadline = DateTime.UtcNow + EmailTimeout;
        while (ResetEmails(sender).Length < count)
        {
            Assert.True(DateTime.UtcNow < deadline, $"Expected {count} reset emails.");
            await Task.Delay(20);
        }

        return ResetEmails(sender)[count - 1];
    }

    private static async Task<bool> IsEmailVerifiedAsync(HttpClient client, string accessToken)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, MeUrl);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        using var response = await client.SendAsync(request);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return json.RootElement.GetProperty("emailVerified").GetBoolean();
    }

    private static async Task<JsonElement> AssertProblemAsync(
        HttpResponseMessage response, string code, HttpStatusCode status = HttpStatusCode.BadRequest)
    {
        Assert.Equal(status, response.StatusCode);
        Assert.Equal(ApiProblems.ContentType, response.Content.Headers.ContentType?.MediaType);

        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(code, json.RootElement.GetProperty("code").GetString());
        return json.RootElement.Clone();
    }

    [GeneratedRegex(@"https?://\S+")]
    private static partial Regex LinkPattern();

    private sealed record Session(string AccessToken, string RefreshToken);
}