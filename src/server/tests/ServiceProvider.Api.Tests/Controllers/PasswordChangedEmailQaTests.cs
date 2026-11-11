using System.Net;
using System.Net.Http.Json;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.RegularExpressions;

using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.IdentityModel.JsonWebTokens;

using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Application.Email;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// QA black-box tests of the "Your password was changed" email (1.4-T3, issue #92), written from the handoff, the task
/// card and Story 1.4 only, through the public HTTP API. Emails are read from the email sender as JSON string values,
/// so the tests do not depend on the shape of the email message: the notice is the message with the subject
/// "Your password was changed", the plain text is a value with the notice text and no tags, the HTML a value with tags.
/// Cases where the email cannot be sent use a second <see cref="ApiFactory"/> on the same database: the first one
/// delivers the reset link and is disposed, the second one does the reset with a failing or blocked sender.
/// </summary>
public sealed partial class PasswordChangedEmailQaTests
{
    private const string SignUpUrl = "/api/auth/sign-up";
    private const string SignInUrl = "/api/auth/sign-in";
    private const string ForgotUrl = "/api/auth/forgot-password";
    private const string ResetUrl = "/api/auth/reset-password";

    private const string OldPassword = "Password1";
    private const string NewPassword = "NewPassw0rd";

    private const string ResetLinkInvalid = "auth.reset_link_invalid";

    private const string NoticeSubject = "Your password was changed";

    private const string NoticeText =
        "The password for your account was just changed. If you did this, there's nothing else to do. " +
        "If you didn't, reset your password now:";

    private const string ForgotPasswordPage = "https://app.example.com/reset-password";

    private const string ManualExpiry =
        "Manual: the reset link lifetime follows the system clock, not the TimeProvider in DI (as X1 in 1.4-T1). " +
        "Check on Docker Compose: request a link, wait 61 minutes, reset with it, and see no notice in Mailpit.";

    private static readonly TimeSpan EmailWait = TimeSpan.FromSeconds(5);
    private static readonly TimeSpan NoEmailWait = TimeSpan.FromSeconds(2);
    private static readonly TimeSpan ResponseWait = TimeSpan.FromSeconds(10);

    private static readonly JsonSerializerOptions EmailJson = new() { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };

    // ---------- notice after a successful reset ----------

    [Fact]
    public async Task N1_after_a_reset_the_stored_address_gets_one_notice_after_the_reset_link_email()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var link = await RequestResetLinkAsync(client, sender, user.Email);

        await ResetSucceedsAsync(client, link, NewPassword);

        var notice = Assert.Single(await WaitForNoticesAsync(sender, 1));
        Assert.Contains(user.Email, notice.Values);
        var resetEmailIndex = IndexOf(sender, email => ResetLinkPattern().IsMatch(email.Json));
        var noticeIndex = IndexOf(sender, IsNotice);
        Assert.True(resetEmailIndex >= 0 && resetEmailIndex < noticeIndex, $"Reset link email at {resetEmailIndex}, notice at {noticeIndex}.");
        await Task.Delay(NoEmailWait);
        Assert.Single(Notices(sender));
    }

    [Fact]
    public async Task N2_notice_has_the_subject_and_the_text_in_plain_text_and_html()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var link = await RequestResetLinkAsync(client, sender, user.Email);

        await ResetSucceedsAsync(client, link, NewPassword);

        var notice = Assert.Single(await WaitForNoticesAsync(sender, 1));
        Assert.Contains(NoticeSubject, notice.Values);
        var plain = Assert.Single(notice.Values, value => !value.Contains('<', StringComparison.Ordinal) && value.Contains("account was just changed", StringComparison.Ordinal));
        Assert.Contains($"{NoticeText} {ForgotPasswordPage}", Normalize(plain), StringComparison.Ordinal);
        var html = Assert.Single(notice.Values, value => TagPattern().IsMatch(value));
        Assert.Contains(NoticeText, HtmlToText(html), StringComparison.Ordinal);
    }

    [Fact]
    public async Task N3_notice_contains_no_reset_token_and_no_userId()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var link = await RequestResetLinkAsync(client, sender, user.Email);

        await ResetSucceedsAsync(client, link, NewPassword);

        var notice = Assert.Single(await WaitForNoticesAsync(sender, 1));
        Assert.DoesNotContain(link.Token, notice.Json, StringComparison.Ordinal);
        Assert.DoesNotContain(Uri.EscapeDataString(link.Token), notice.Json, StringComparison.Ordinal);
        Assert.DoesNotContain(link.UserId, notice.Json, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("token=", notice.Json, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("userId=", notice.Json, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task N4_notice_links_to_the_forgot_password_page_with_no_query_in_both_versions()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var link = await RequestResetLinkAsync(client, sender, user.Email);

        await ResetSucceedsAsync(client, link, NewPassword);

        var notice = Assert.Single(await WaitForNoticesAsync(sender, 1));
        var plain = Assert.Single(notice.Values, value => !value.Contains('<', StringComparison.Ordinal) && value.Contains("account was just changed", StringComparison.Ordinal));
        var html = Assert.Single(notice.Values, value => TagPattern().IsMatch(value));
        foreach (var version in new[] { plain, WebUtility.HtmlDecode(html) })
        {
            var links = AppLinkPattern().Matches(version).Select(match => match.Value.TrimEnd('.', ',')).ToList();
            Assert.NotEmpty(links);
            Assert.All(links, url => Assert.Equal(ForgotPasswordPage, url));
        }
    }

    [Fact]
    public async Task N5_each_successful_reset_sends_exactly_one_notice()
    {
        var sender = new RecordingEmailSender();
        var clock = new MutableTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(sender, clock);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);

        var first = await RequestResetLinkAsync(client, sender, user.Email);
        await ResetSucceedsAsync(client, first, NewPassword);
        await WaitForNoticesAsync(sender, 1);
        // Past the one-email-per-minute limit of forgot-password, so a second link is sent.
        clock.Advance(TimeSpan.FromMinutes(2));
        var second = await RequestResetLinkAsync(client, sender, user.Email);
        await ResetSucceedsAsync(client, second, "Another1Pass");

        await WaitForNoticesAsync(sender, 2);
        await Task.Delay(NoEmailWait);
        var notices = Notices(sender);
        Assert.Equal(2, notices.Count);
        Assert.All(notices, notice => Assert.Contains(user.Email, notice.Values));
    }

    // ---------- no notice after a failed reset ----------

    [Theory]
    [InlineData("Short1A")]
    [InlineData("password1")]
    [InlineData("Password")]
    public async Task F1_weak_password_sends_no_notice(string weakPassword)
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var link = await RequestResetLinkAsync(client, sender, user.Email);

        using var response = await ResetAsync(client, link.UserId, link.Token, weakPassword);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        await Task.Delay(NoEmailWait);
        Assert.Empty(Notices(sender));
    }

    [Fact]
    public async Task F2_used_link_sends_no_second_notice()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var link = await RequestResetLinkAsync(client, sender, user.Email);
        await ResetSucceedsAsync(client, link, NewPassword);
        await WaitForNoticesAsync(sender, 1);

        using var second = await ResetAsync(client, link.UserId, link.Token, "Another1Pass");

        await AssertResetLinkInvalidAsync(second);
        await Task.Delay(NoEmailWait);
        Assert.Single(Notices(sender));
    }

    [Fact]
    public async Task F3_edited_token_sends_no_notice()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var link = await RequestResetLinkAsync(client, sender, user.Email);

        using var response = await ResetAsync(client, link.UserId, EditToken(link.Token), NewPassword);

        await AssertResetLinkInvalidAsync(response);
        await Task.Delay(NoEmailWait);
        Assert.Empty(Notices(sender));
    }

    [Fact]
    public async Task F4_unknown_user_sends_no_notice()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var link = await RequestResetLinkAsync(client, sender, user.Email);

        using var response = await ResetAsync(client, Guid.NewGuid().ToString(), link.Token, NewPassword);

        await AssertResetLinkInvalidAsync(response);
        await Task.Delay(NoEmailWait);
        Assert.Empty(Notices(sender));
    }

    [Fact]
    public async Task F5_token_of_one_user_with_another_userId_sends_no_notice()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var userA = await SignUpAsync(client);
        var userB = await SignUpAsync(client);
        var linkA = await RequestResetLinkAsync(client, sender, userA.Email);

        using var response = await ResetAsync(client, userB.Id, linkA.Token, NewPassword);

        await AssertResetLinkInvalidAsync(response);
        await Task.Delay(NoEmailWait);
        Assert.Empty(Notices(sender));
    }

    [Fact(Skip = ManualExpiry)]
    public async Task F6_link_older_than_60_minutes_sends_no_notice()
    {
        var sender = new RecordingEmailSender();
        var clock = new MutableTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(sender, clock);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var link = await RequestResetLinkAsync(client, sender, user.Email);

        clock.Advance(TimeSpan.FromMinutes(61));
        using var response = await ResetAsync(client, link.UserId, link.Token, NewPassword);

        await AssertResetLinkInvalidAsync(response);
        await Task.Delay(NoEmailWait);
        Assert.Empty(Notices(sender));
    }

    // ---------- look-alike address on the Forgot password page ----------

    [Fact]
    public async Task L1_address_typed_in_other_case_both_emails_go_only_to_the_stored_address()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var typed = user.Email.ToUpperInvariant();

        var link = await RequestResetLinkAsync(client, sender, typed, user.Email);
        await ResetSucceedsAsync(client, link, NewPassword);

        await WaitForNoticesAsync(sender, 1);
        AssertBothEmailsGoOnlyTo(sender, user.Email, typed);
    }

    [Fact]
    public async Task L2_address_typed_with_a_long_s_both_emails_go_only_to_the_stored_address()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        // "qa.pass…" typed as "qa.paſs…": U+017F LATIN SMALL LETTER LONG S in place of the first "s".
        var typed = ReplaceFirst(user.Email, "s", "ſ");
        Assert.NotEqual(user.Email, typed);

        var link = await RequestResetLinkAsync(client, sender, typed, user.Email);
        await ResetSucceedsAsync(client, link, NewPassword);

        await WaitForNoticesAsync(sender, 1);
        AssertBothEmailsGoOnlyTo(sender, user.Email, typed);
    }

    // ---------- the reset does not depend on the email ----------

    [Fact]
    public async Task D1_reset_returns_200_with_a_session_when_the_notice_cannot_be_sent()
    {
        var connectionString = await SqlServerTestDatabase.GetConnectionStringAsync();
        var (user, link) = await SignUpAndGetResetLinkAsync(connectionString);
        var failing = new RecordingEmailSender { Failure = new EmailSendException("QA: the email service is down.") };
        using var factory = new ApiFactory(connectionString: connectionString, emailSender: failing);
        using var client = factory.CreateClient();

        using var response = await ResetAsync(client, link.UserId, link.Token, NewPassword);

        await AssertSessionAsync(response);
        using var signIn = await client.PostAsJsonAsync(SignInUrl, new { email = user.Email, password = NewPassword });
        Assert.Equal(HttpStatusCode.OK, signIn.StatusCode);
    }

    [Fact]
    public async Task D2_failed_notice_is_logged_with_the_user_id_and_no_address_link_or_token()
    {
        var connectionString = await SqlServerTestDatabase.GetConnectionStringAsync();
        var (user, link) = await SignUpAndGetResetLinkAsync(connectionString);
        var failing = new RecordingEmailSender { Failure = new EmailSendException("QA: the email service is down.") };
        var logs = new RecordingLoggerProvider();
        using var factory = new ApiFactory(
            connectionString: connectionString,
            emailSender: failing,
            configureServices: services => services.AddSingleton<ILoggerProvider>(logs));
        using var client = factory.CreateClient();

        using (var response = await ResetAsync(client, link.UserId, link.Token, NewPassword))
        {
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        }

        await WaitUntilAsync(() => FailureLines(logs, user.Id).Count > 0);
        Assert.True(FailureLines(logs, user.Id).Count > 0, $"No warning or error with the user id {user.Id} in the logs:\n{logs.Text}");
        await Task.Delay(NoEmailWait);
        var text = logs.Text;
        Assert.DoesNotContain(user.Email, text, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain(ForgotPasswordPage, text, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain(link.Token, text, StringComparison.Ordinal);
        Assert.DoesNotContain(Uri.EscapeDataString(link.Token), text, StringComparison.Ordinal);
        Assert.DoesNotContain(NewPassword, text, StringComparison.Ordinal);
    }

    [Fact]
    public async Task D3_reset_answers_without_waiting_for_the_notice_to_be_sent()
    {
        var connectionString = await SqlServerTestDatabase.GetConnectionStringAsync();
        var (user, link) = await SignUpAndGetResetLinkAsync(connectionString);
        var blocked = new BlockedEmailSender();
        using var factory = new ApiFactory(connectionString: connectionString, emailSender: blocked);
        using var client = factory.CreateClient();

        try
        {
            var reset = ResetAsync(client, link.UserId, link.Token, NewPassword);
            var finished = await Task.WhenAny(reset, Task.Delay(ResponseWait));

            Assert.True(finished == reset, "The reset did not answer while the email send was blocked.");
            using var response = await reset;
            await AssertSessionAsync(response);
        }
        finally
        {
            blocked.Release();
        }

        await WaitUntilAsync(() => blocked.Sent.Any(IsNotice));
        var notice = Assert.Single(blocked.Sent, IsNotice);
        Assert.Contains(user.Email, notice.Values);
    }

    // ---------- helpers ----------

    private static async Task<ApiFactory> DatabaseFactoryAsync(RecordingEmailSender sender, TimeProvider? clock = null) =>
        new(
            connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(),
            emailSender: sender,
            configureServices: clock is null ? null : services => services.AddSingleton(clock));

    /// <summary>
    /// Signs up and requests a reset link on an API of its own, which is disposed before the test goes on, so the
    /// notice can only be sent by the API that does the reset.
    /// </summary>
    private static async Task<(SignedUpUser User, ResetLink Link)> SignUpAndGetResetLinkAsync(string connectionString)
    {
        var sender = new RecordingEmailSender();
        using var factory = new ApiFactory(connectionString: connectionString, emailSender: sender);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var link = await RequestResetLinkAsync(client, sender, user.Email);
        return (user, link);
    }

    // Has an "s" in "pass", for the long-s look-alike.
    private static string NewEmail() => $"qa.pass.{Guid.NewGuid():N}@example.com";

    private static async Task<SignedUpUser> SignUpAsync(HttpClient client)
    {
        var email = NewEmail();
        using var response = await client.PostAsJsonAsync(SignUpUrl, new { email, password = OldPassword, timeZoneId = "America/Chicago" });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var session = (await response.Content.ReadFromJsonAsync<Tokens>())!;

        // The user id is the "sub" claim of the access token, the same claim the API reads.
        return new SignedUpUser(email, new JsonWebToken(session.AccessToken).Subject);
    }

    private static Task<HttpResponseMessage> ForgotAsync(HttpClient client, string email) =>
        client.PostAsJsonAsync(ForgotUrl, new { email });

    private static Task<HttpResponseMessage> ResetAsync(HttpClient client, string userId, string token, string newPassword) =>
        client.PostAsJsonAsync(ResetUrl, new { userId, token, newPassword });

    private static async Task ResetSucceedsAsync(HttpClient client, ResetLink link, string newPassword)
    {
        using var response = await ResetAsync(client, link.UserId, link.Token, newPassword);
        await AssertSessionAsync(response);
    }

    /// <summary>Requests a reset link for <paramref name="typed"/> and reads it from the email to <paramref name="stored"/>.</summary>
    private static async Task<ResetLink> RequestResetLinkAsync(HttpClient client, RecordingEmailSender sender, string typed, string? stored = null)
    {
        stored ??= typed;
        var before = ResetEmails(sender, stored).Count;
        using (var response = await ForgotAsync(client, typed))
        {
            Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        }

        await WaitUntilAsync(() => ResetEmails(sender, stored).Count > before);
        var emails = ResetEmails(sender, stored);
        Assert.True(emails.Count > before, $"No reset link email to {stored} after forgot-password for {typed}.");
        var match = ResetLinkPattern().Match(emails[^1].Json);
        return new ResetLink(WebUtility.UrlDecode(match.Groups["userId"].Value), WebUtility.UrlDecode(match.Groups["token"].Value));
    }

    private static Email ToEmail(EmailMessage message)
    {
        var json = JsonSerializer.Serialize(message, message.GetType(), EmailJson);
        using var document = JsonDocument.Parse(json);
        var values = new List<string>();
        CollectStrings(document.RootElement, values);
        return new Email(json, values);
    }

    private static void CollectStrings(JsonElement element, List<string> values)
    {
        switch (element.ValueKind)
        {
            case JsonValueKind.String:
                values.Add(element.GetString()!);
                break;
            case JsonValueKind.Object:
                foreach (var property in element.EnumerateObject())
                {
                    CollectStrings(property.Value, values);
                }

                break;
            case JsonValueKind.Array:
                foreach (var item in element.EnumerateArray())
                {
                    CollectStrings(item, values);
                }

                break;
        }
    }

    private static List<Email> Emails(RecordingEmailSender sender) => [.. sender.Sent.Select(ToEmail)];

    /// <summary>Emails with a string value equal to <paramref name="recipient"/>, compared exactly (ordinal).</summary>
    private static List<Email> EmailsTo(RecordingEmailSender sender, string recipient) =>
        [.. Emails(sender).Where(email => email.Values.Contains(recipient, StringComparer.Ordinal))];

    private static List<Email> ResetEmails(RecordingEmailSender sender, string recipient) =>
        [.. EmailsTo(sender, recipient).Where(email => ResetLinkPattern().IsMatch(email.Json))];

    private static bool IsNotice(Email email) => email.Values.Contains(NoticeSubject, StringComparer.Ordinal);

    private static List<Email> Notices(RecordingEmailSender sender) => [.. Emails(sender).Where(IsNotice)];

    private static async Task<List<Email>> WaitForNoticesAsync(RecordingEmailSender sender, int count)
    {
        await WaitUntilAsync(() => Notices(sender).Count >= count);
        var notices = Notices(sender);
        Assert.True(notices.Count >= count, $"Expected {count} \"{NoticeSubject}\" email(s), got {notices.Count}.");
        return notices;
    }

    private static int IndexOf(RecordingEmailSender sender, Func<Email, bool> predicate) =>
        Emails(sender).FindIndex(email => predicate(email));

    private static void AssertBothEmailsGoOnlyTo(RecordingEmailSender sender, string stored, string typed)
    {
        Assert.Single(ResetEmails(sender, stored));
        Assert.Single(EmailsTo(sender, stored), IsNotice);
        Assert.Empty(EmailsTo(sender, typed));
        Assert.All(Notices(sender), notice => Assert.Contains(stored, notice.Values));
    }

    private static List<string> FailureLines(RecordingLoggerProvider logs, string userId) =>
        [.. logs.Text.Split('\n').Where(line =>
            (line.StartsWith("Warning ", StringComparison.Ordinal) || line.StartsWith("Error ", StringComparison.Ordinal) || line.StartsWith("Critical ", StringComparison.Ordinal))
            && line.Contains(userId, StringComparison.OrdinalIgnoreCase))];

    private static async Task WaitUntilAsync(Func<bool> condition)
    {
        var deadline = DateTime.UtcNow + EmailWait;
        while (!condition() && DateTime.UtcNow < deadline)
        {
            await Task.Delay(50);
        }
    }

    private static string Normalize(string text) => WhitespacePattern().Replace(text, " ").Trim();

    private static string HtmlToText(string html) => Normalize(WebUtility.HtmlDecode(TagPattern().Replace(html, " ")));

    private static string ReplaceFirst(string text, string oldValue, string newValue)
    {
        var i = text.IndexOf(oldValue, StringComparison.Ordinal);
        return text[..i] + newValue + text[(i + oldValue.Length)..];
    }

    private static string EditToken(string token)
    {
        var chars = token.ToCharArray();
        var i = chars.Length / 2;
        chars[i] = chars[i] == 'A' ? 'B' : 'A';
        return new string(chars);
    }

    private static async Task AssertSessionAsync(HttpResponseMessage response)
    {
        var body = await response.Content.ReadAsStringAsync();
        Assert.True(response.StatusCode == HttpStatusCode.OK, $"Expected 200, got {(int)response.StatusCode}: {body}");
        using var json = JsonDocument.Parse(body);
        var root = json.RootElement;
        Assert.False(string.IsNullOrEmpty(root.GetProperty("accessToken").GetString()));
        Assert.False(string.IsNullOrEmpty(root.GetProperty("refreshToken").GetString()));
        root.GetProperty("accessTokenExpiresAt").GetDateTimeOffset();
        root.GetProperty("refreshTokenExpiresAt").GetDateTimeOffset();
    }

    private static async Task AssertResetLinkInvalidAsync(HttpResponseMessage response)
    {
        var body = await response.Content.ReadAsStringAsync();
        Assert.True(response.StatusCode == HttpStatusCode.BadRequest, $"Expected 400, got {(int)response.StatusCode}: {body}");
        using var json = JsonDocument.Parse(body);
        Assert.Equal(ResetLinkInvalid, json.RootElement.GetProperty("code").GetString());
    }

    [GeneratedRegex(@"https://app\.example\.com/reset-password\?userId=(?<userId>[^&\s""<\\]+)&(?:amp;)?token=(?<token>[^&\s""<\\]+)")]
    private static partial Regex ResetLinkPattern();

    [GeneratedRegex(@"https://app\.example\.com[^\s""'<>\\]*")]
    private static partial Regex AppLinkPattern();

    [GeneratedRegex(@"<[^>]+>")]
    private static partial Regex TagPattern();

    [GeneratedRegex(@"\s+")]
    private static partial Regex WhitespacePattern();

    private sealed record SignedUpUser(string Email, string Id);

    private sealed record ResetLink(string UserId, string Token);

    private sealed record Tokens(string AccessToken, string RefreshToken);

    private sealed record Email(string Json, IReadOnlyList<string> Values);

    /// <summary>An email sender whose sends wait until <see cref="Release"/>, to show the reset does not wait for them.</summary>
    private sealed class BlockedEmailSender : IEmailSender
    {
        private readonly TaskCompletionSource _released = new(TaskCreationOptions.RunContinuationsAsynchronously);
        private readonly List<EmailMessage> _sent = [];

        public IReadOnlyList<Email> Sent
        {
            get
            {
                lock (_sent)
                {
                    return [.. _sent.Select(ToEmail)];
                }
            }
        }

        public void Release() => _released.TrySetResult();

        public async Task SendAsync(EmailMessage message, CancellationToken cancellationToken)
        {
            await _released.Task.WaitAsync(cancellationToken);
            lock (_sent)
            {
                _sent.Add(message);
            }
        }
    }
}