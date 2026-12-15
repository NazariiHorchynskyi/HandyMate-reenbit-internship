using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.RegularExpressions;

using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.JsonWebTokens;

using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// QA black-box tests of the password reset endpoints (1.4-T1, issue #23), written from the handoff, Story 1.4
/// and decisions D2, D5, D6 only, through the public HTTP API. For forgot-password, D6 is replaced by the client's
/// decision of 2026-11-12: an email with no account gets <c>400 auth.account_not_found</c> (1.4-T5). Emails are read from <see cref="RecordingEmailSender"/>
/// as serialized JSON, so the tests do not depend on the shape of the email message.
/// Time-dependent cases replace the <see cref="TimeProvider"/> in DI with a <see cref="MutableTimeProvider"/>.
/// </summary>
public sealed partial class PasswordResetQaTests
{
    private const string SignUpUrl = "/api/auth/sign-up";
    private const string SignInUrl = "/api/auth/sign-in";
    private const string RefreshUrl = "/api/auth/refresh";
    private const string MeUrl = "/api/me";
    private const string ConfirmEmailUrl = "/api/auth/confirm-email";
    private const string ResendConfirmationUrl = "/api/auth/resend-confirmation";
    private const string ForgotUrl = "/api/auth/forgot-password";
    private const string CheckUrl = "/api/auth/reset-password/check";
    private const string ResetUrl = "/api/auth/reset-password";

    private const string OldPassword = "Password1";
    private const string NewPassword = "NewPassw0rd";

    private const string ResetLinkInvalid = "auth.reset_link_invalid";
    private const string ValidationFailed = "validation.failed";
    private const string PasswordTooWeak = "auth.password_too_weak";
    private const string RateLimitExceeded = "rate_limit.exceeded";
    private const string AccountNotFound = "auth.account_not_found";

    private const string ManualExpiry =
        "Manual: the reset link lifetime does not follow the TimeProvider in DI (the access token and the one-email-per-minute " +
        "limit do), so 60 minutes cannot be simulated here. Check on Docker Compose: wait 61 minutes, then open the link.";

    private static readonly TimeSpan EmailWait = TimeSpan.FromSeconds(5);
    private static readonly TimeSpan NoEmailWait = TimeSpan.FromSeconds(1);

    private static readonly JsonSerializerOptions EmailJson = new() { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };

    private static readonly string[] AllowedProblemProperties = ["code", "errors", "status", "title", "type"];

    private static readonly string[] SystemDetailMarkers =
        ["Exception", "   at ", "StackTrace", "Microsoft.", "System.", "ServiceProvider.", "SqlClient", "stack"];

    // ---------- forgot-password ----------

    [Fact]
    public async Task F1_registered_email_returns_202_with_no_body_and_sends_one_email()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);

        using var response = await ForgotAsync(client, user.Email);

        await AssertAcceptedEmptyAsync(response);
        await WaitForResetEmailsAsync(sender, user.Email, 1);
        await Task.Delay(NoEmailWait);
        Assert.Single(ResetEmails(sender, user.Email));
    }

    [Fact]
    public async Task F2_unknown_email_returns_400_account_not_found_and_sends_no_email()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();

        using var response = await ForgotAsync(client, NewEmail());

        await AssertAccountNotFoundAsync(response);
        await Task.Delay(NoEmailWait);
        Assert.Empty(sender.Sent);
    }

    [Fact]
    public async Task F3_invalid_email_returns_400_account_not_found_and_sends_no_email()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();

        using var response = await ForgotAsync(client, "not-an-email");

        await AssertAccountNotFoundAsync(response);
        await Task.Delay(NoEmailWait);
        Assert.Empty(sender.Sent);
    }

    [Fact]
    public async Task F4_unknown_email_twice_within_a_minute_returns_the_same_account_not_found()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var email = NewEmail();

        using var first = await ForgotAsync(client, email);
        using var second = await ForgotAsync(client, email);

        // The one-email-per-minute limit is only for registered addresses: the second try is not "accepted".
        await AssertAccountNotFoundAsync(first);
        await AssertAccountNotFoundAsync(second);
        await Task.Delay(NoEmailWait);
        Assert.Empty(sender.Sent);
    }

    [Fact]
    public async Task F5_missing_body_returns_400_validation_failed()
    {
        using var factory = await DatabaseFactoryAsync(new RecordingEmailSender());
        using var client = factory.CreateClient();
        using var content = new StringContent(string.Empty, null, "application/json");

        using var response = await client.PostAsync(ForgotUrl, content);

        var problem = await AssertProblemAsync(response, HttpStatusCode.BadRequest);
        Assert.Equal(ValidationFailed, problem.GetProperty("code").GetString());
    }

    [Fact]
    public async Task F6_second_request_within_a_minute_returns_202_but_sends_no_second_email()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);

        using var first = await ForgotAsync(client, user.Email);
        await WaitForResetEmailsAsync(sender, user.Email, 1);
        using var second = await ForgotAsync(client, user.Email);

        await AssertAcceptedEmptyAsync(first);
        await AssertAcceptedEmptyAsync(second);
        await Task.Delay(NoEmailWait);
        Assert.Single(ResetEmails(sender, user.Email));
    }

    // ---------- email ----------

    [Fact]
    public async Task E1_email_goes_to_the_address_stored_on_the_account()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var typed = user.Email.ToUpperInvariant();

        using var response = await ForgotAsync(client, typed);

        await AssertAcceptedEmptyAsync(response);
        var email = Assert.Single(await WaitForResetEmailsAsync(sender, user.Email, 1));
        Assert.Contains($"\"{user.Email}\"", email, StringComparison.Ordinal);
        Assert.DoesNotContain($"\"{typed}\"", email, StringComparison.Ordinal);
    }

    [Fact]
    public async Task E2_email_contains_a_reset_link_that_works()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);

        var link = await RequestResetLinkAsync(client, sender, user.Email);

        Assert.Equal(Guid.Parse(user.Id), Guid.Parse(link.UserId));
        using var check = await CheckAsync(client, link.UserId, link.Token);
        await AssertNoContentAsync(check);
    }

    // ---------- check ----------

    [Fact]
    public async Task C1_valid_link_returns_204()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var link = await RequestResetLinkAsync(client, sender, user.Email);

        using var response = await CheckAsync(client, link.UserId, link.Token);

        await AssertNoContentAsync(response);
    }

    [Fact]
    public async Task C2_edited_token_returns_400_reset_link_invalid()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var link = await RequestResetLinkAsync(client, sender, user.Email);

        using var response = await CheckAsync(client, link.UserId, EditToken(link.Token));

        await AssertResetLinkInvalidAsync(response);
    }

    [Fact]
    public async Task C3_token_of_one_user_with_another_userId_returns_400_reset_link_invalid()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var userA = await SignUpAsync(client);
        var userB = await SignUpAsync(client);
        var linkA = await RequestResetLinkAsync(client, sender, userA.Email);

        using var response = await CheckAsync(client, userB.Id, linkA.Token);

        await AssertResetLinkInvalidAsync(response);
    }

    [Fact]
    public async Task C4_unknown_user_returns_400_reset_link_invalid()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var link = await RequestResetLinkAsync(client, sender, user.Email);

        using var response = await CheckAsync(client, Guid.NewGuid().ToString(), link.Token);

        await AssertResetLinkInvalidAsync(response);
    }

    [Fact]
    public async Task C5_userId_that_is_not_a_guid_returns_a_400_with_a_code_and_no_system_details()
    {
        // Agreed with the reviewer: any 400 with a known code is fine; a 500 or leaked details is a fail.
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var link = await RequestResetLinkAsync(client, sender, user.Email);

        using var check = await CheckAsync(client, "abc", link.Token);
        using var reset = await ResetAsync(client, "abc", link.Token, NewPassword);

        Assert.False(string.IsNullOrEmpty((await AssertProblemAsync(check, HttpStatusCode.BadRequest)).GetProperty("code").GetString()));
        Assert.False(string.IsNullOrEmpty((await AssertProblemAsync(reset, HttpStatusCode.BadRequest)).GetProperty("code").GetString()));
    }

    [Fact]
    public async Task C6_check_changes_nothing_and_the_link_still_resets_the_password()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var link = await RequestResetLinkAsync(client, sender, user.Email);

        using var check1 = await CheckAsync(client, link.UserId, link.Token);
        using var check2 = await CheckAsync(client, link.UserId, link.Token);
        using var reset = await ResetAsync(client, link.UserId, link.Token, NewPassword);

        await AssertNoContentAsync(check1);
        await AssertNoContentAsync(check2);
        Assert.Equal(HttpStatusCode.OK, reset.StatusCode);
    }

    // ---------- reset ----------

    [Theory]
    [InlineData("Short1A")]
    [InlineData("password1")]
    [InlineData("Password")]
    public async Task R1_weak_new_password_returns_400_with_password_too_weak_on_newPassword(string weakPassword)
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var link = await RequestResetLinkAsync(client, sender, user.Email);

        using var response = await ResetAsync(client, link.UserId, link.Token, weakPassword);

        var problem = await AssertProblemAsync(response, HttpStatusCode.BadRequest);
        Assert.Equal(ValidationFailed, problem.GetProperty("code").GetString());
        Assert.Contains(
            problem.GetProperty("errors").EnumerateArray(),
            error => error.GetProperty("field").GetString() == "newPassword"
                && error.GetProperty("code").GetString() == PasswordTooWeak);
    }

    [Fact]
    public async Task R2_link_still_works_after_a_weak_password_was_refused()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var link = await RequestResetLinkAsync(client, sender, user.Email);

        using var weak = await ResetAsync(client, link.UserId, link.Token, "weak");
        using var check = await CheckAsync(client, link.UserId, link.Token);

        Assert.Equal(HttpStatusCode.BadRequest, weak.StatusCode);
        await AssertNoContentAsync(check);
    }

    [Fact]
    public async Task R3_successful_reset_returns_200_with_a_session_and_no_store()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var link = await RequestResetLinkAsync(client, sender, user.Email);

        using var response = await ResetAsync(client, link.UserId, link.Token, NewPassword);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var body = json.RootElement;
        Assert.False(string.IsNullOrEmpty(body.GetProperty("accessToken").GetString()));
        Assert.False(string.IsNullOrEmpty(body.GetProperty("refreshToken").GetString()));
        body.GetProperty("accessTokenExpiresAt").GetDateTimeOffset();
        body.GetProperty("refreshTokenExpiresAt").GetDateTimeOffset();
    }

    [Fact]
    public async Task R4_after_reset_the_old_password_fails_and_the_new_one_signs_in()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var link = await RequestResetLinkAsync(client, sender, user.Email);
        using (var reset = await ResetAsync(client, link.UserId, link.Token, NewPassword))
        {
            Assert.Equal(HttpStatusCode.OK, reset.StatusCode);
        }

        using var oldSignIn = await client.PostAsJsonAsync(SignInUrl, new { email = user.Email, password = OldPassword });
        using var newSignIn = await client.PostAsJsonAsync(SignInUrl, new { email = user.Email, password = NewPassword });

        var problem = await AssertProblemAsync(oldSignIn, HttpStatusCode.Unauthorized);
        Assert.Equal("auth.invalid_credentials", problem.GetProperty("code").GetString());
        Assert.Equal(HttpStatusCode.OK, newSignIn.StatusCode);
    }

    [Fact]
    public async Task R5_new_session_works_and_the_email_counts_as_confirmed()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var link = await RequestResetLinkAsync(client, sender, user.Email);
        using var reset = await ResetAsync(client, link.UserId, link.Token, NewPassword);
        var session = await ReadTokensAsync(reset);

        using var me = await GetMeAsync(client, session.AccessToken);
        using var refresh = await client.PostAsJsonAsync(RefreshUrl, new { refreshToken = session.RefreshToken });

        Assert.Equal(HttpStatusCode.OK, me.StatusCode);
        using var json = JsonDocument.Parse(await me.Content.ReadAsStringAsync());
        Assert.True(json.RootElement.GetProperty("emailVerified").GetBoolean());
        Assert.Equal(HttpStatusCode.OK, refresh.StatusCode);
    }

    // ---------- single use ----------

    [Fact]
    public async Task U1_the_same_link_used_twice_is_refused()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var link = await RequestResetLinkAsync(client, sender, user.Email);
        using (var first = await ResetAsync(client, link.UserId, link.Token, NewPassword))
        {
            Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        }

        using var check = await CheckAsync(client, link.UserId, link.Token);
        using var second = await ResetAsync(client, link.UserId, link.Token, "Another1Pass");

        await AssertResetLinkInvalidAsync(check);
        await AssertResetLinkInvalidAsync(second);
    }

    [Fact]
    public async Task U2_an_older_link_is_refused_after_a_newer_one_was_used()
    {
        var sender = new RecordingEmailSender();
        var clock = new MutableTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(sender, clock);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var older = await RequestResetLinkAsync(client, sender, user.Email);
        // Past the one-email-per-minute limit, so a second email is sent.
        clock.Advance(TimeSpan.FromMinutes(2));
        using (var forgot = await ForgotAsync(client, user.Email))
        {
            await AssertAcceptedEmptyAsync(forgot);
        }

        var newer = ParseResetLink((await WaitForResetEmailsAsync(sender, user.Email, 2))[1]);
        using (var reset = await ResetAsync(client, newer.UserId, newer.Token, NewPassword))
        {
            Assert.Equal(HttpStatusCode.OK, reset.StatusCode);
        }

        using var check = await CheckAsync(client, older.UserId, older.Token);
        using var resetOlder = await ResetAsync(client, older.UserId, older.Token, "Another1Pass");

        await AssertResetLinkInvalidAsync(check);
        await AssertResetLinkInvalidAsync(resetOlder);
    }

    // ---------- expiry ----------

    [Fact(Skip = ManualExpiry)]
    public async Task X1_link_older_than_60_minutes_is_refused()
    {
        var sender = new RecordingEmailSender();
        var clock = new MutableTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(sender, clock);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var link = await RequestResetLinkAsync(client, sender, user.Email);

        clock.Advance(TimeSpan.FromMinutes(61));
        using var check = await CheckAsync(client, link.UserId, link.Token);
        using var reset = await ResetAsync(client, link.UserId, link.Token, NewPassword);

        await AssertResetLinkInvalidAsync(check);
        await AssertResetLinkInvalidAsync(reset);
    }

    [Fact(Skip = ManualExpiry)]
    public async Task X2_link_59_minutes_old_still_works()
    {
        var sender = new RecordingEmailSender();
        var clock = new MutableTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(sender, clock);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var link = await RequestResetLinkAsync(client, sender, user.Email);

        clock.Advance(TimeSpan.FromMinutes(59));
        using var check = await CheckAsync(client, link.UserId, link.Token);

        await AssertNoContentAsync(check);
    }

    // ---------- other sessions ----------

    [Fact]
    public async Task S1_refresh_token_issued_before_the_reset_is_rejected_afterwards()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var link = await RequestResetLinkAsync(client, sender, user.Email);
        using (var reset = await ResetAsync(client, link.UserId, link.Token, NewPassword))
        {
            Assert.Equal(HttpStatusCode.OK, reset.StatusCode);
        }

        using var refresh = await client.PostAsJsonAsync(RefreshUrl, new { refreshToken = user.Session.RefreshToken });

        Assert.NotEqual(HttpStatusCode.OK, refresh.StatusCode);
        var problem = await AssertProblemAsync(refresh, refresh.StatusCode);
        Assert.Equal("auth.refresh_token_invalid", problem.GetProperty("code").GetString());
    }

    [Fact]
    public async Task S2_access_token_issued_before_the_reset_is_rejected_at_once()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var link = await RequestResetLinkAsync(client, sender, user.Email);
        using var reset = await ResetAsync(client, link.UserId, link.Token, NewPassword);
        Assert.Equal(HttpStatusCode.OK, reset.StatusCode);
        var newSession = await ReadTokensAsync(reset);

        using var thisDevice = await GetMeAsync(client, newSession.AccessToken);
        using var otherDevice = await GetMeAsync(client, user.Session.AccessToken);

        Assert.Equal(HttpStatusCode.OK, thisDevice.StatusCode);
        var problem = await AssertProblemAsync(otherDevice, HttpStatusCode.Unauthorized);
        Assert.Equal("auth.unauthorized", problem.GetProperty("code").GetString());
    }

    // ---------- links cancel each other ----------

    [Fact(Skip = "Not verifiable: a reset confirms the email, so confirm-email answers 204 per openapi")]
    public async Task L1_reset_cancels_an_open_email_confirmation_link()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var confirmation = await WaitForConfirmationLinkAsync(sender, user.Email);
        var link = await RequestResetLinkAsync(client, sender, user.Email);
        using (var reset = await ResetAsync(client, link.UserId, link.Token, NewPassword))
        {
            Assert.Equal(HttpStatusCode.OK, reset.StatusCode);
        }

        using var confirm = await client.PostAsJsonAsync(ConfirmEmailUrl, new { userId = confirmation.UserId, token = confirmation.Token });

        var problem = await AssertProblemAsync(confirm, HttpStatusCode.BadRequest);
        Assert.Equal("auth.confirmation_link_invalid", problem.GetProperty("code").GetString());
    }

    [Fact]
    public async Task L2_requesting_a_new_confirmation_email_cancels_open_reset_links()
    {
        var sender = new RecordingEmailSender();
        var clock = new MutableTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(sender, clock);
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var link = await RequestResetLinkAsync(client, sender, user.Email);
        // Past the one-email-per-minute limit of the sign-up confirmation email.
        clock.Advance(TimeSpan.FromMinutes(2));
        var confirmationsBefore = ConfirmationEmails(sender, user.Email).Count;

        using var request = new HttpRequestMessage(HttpMethod.Post, ResendConfirmationUrl);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", user.Session.AccessToken);
        using (var resend = await client.SendAsync(request))
        {
            Assert.Equal(HttpStatusCode.Accepted, resend.StatusCode);
        }

        await WaitUntilAsync(() => ConfirmationEmails(sender, user.Email).Count > confirmationsBefore);
        using var check = await CheckAsync(client, link.UserId, link.Token);

        await AssertResetLinkInvalidAsync(check);
    }

    // ---------- rate limits (each test has its own ApiFactory) ----------

    [Fact]
    public async Task RL1_forgot_password_over_10_requests_returns_429()
    {
        using var factory = await DatabaseFactoryAsync(new RecordingEmailSender());
        using var client = factory.CreateClient();

        for (var i = 0; i < 10; i++)
        {
            using var allowed = await ForgotAsync(client, NewEmail());
            // Unknown emails count too: the limit per IP is the protection against checking many emails.
            Assert.Equal(HttpStatusCode.BadRequest, allowed.StatusCode);
        }

        using var limited = await ForgotAsync(client, NewEmail());

        var problem = await AssertProblemAsync(limited, HttpStatusCode.TooManyRequests);
        Assert.Equal(RateLimitExceeded, problem.GetProperty("code").GetString());
    }

    [Fact]
    public async Task RL2_check_and_reset_together_over_20_requests_return_429()
    {
        using var factory = await DatabaseFactoryAsync(new RecordingEmailSender());
        using var client = factory.CreateClient();
        var userId = Guid.NewGuid().ToString();

        for (var i = 0; i < 10; i++)
        {
            using var check = await CheckAsync(client, userId, "invalid-token");
            Assert.Equal(HttpStatusCode.BadRequest, check.StatusCode);
            using var reset = await ResetAsync(client, userId, "invalid-token", NewPassword);
            Assert.Equal(HttpStatusCode.BadRequest, reset.StatusCode);
        }

        using var limitedCheck = await CheckAsync(client, userId, "invalid-token");
        using var limitedReset = await ResetAsync(client, userId, "invalid-token", NewPassword);

        Assert.Equal(RateLimitExceeded, (await AssertProblemAsync(limitedCheck, HttpStatusCode.TooManyRequests)).GetProperty("code").GetString());
        Assert.Equal(RateLimitExceeded, (await AssertProblemAsync(limitedReset, HttpStatusCode.TooManyRequests)).GetProperty("code").GetString());
    }

    [Fact]
    public async Task RL3_forgot_password_limit_does_not_block_check()
    {
        using var factory = await DatabaseFactoryAsync(new RecordingEmailSender());
        using var client = factory.CreateClient();
        for (var i = 0; i < 11; i++)
        {
            using var forgot = await ForgotAsync(client, NewEmail());
        }

        using (var limited = await ForgotAsync(client, NewEmail()))
        {
            Assert.Equal(HttpStatusCode.TooManyRequests, limited.StatusCode);
        }

        using var check = await CheckAsync(client, Guid.NewGuid().ToString(), "invalid-token");

        await AssertResetLinkInvalidAsync(check);
    }

    // ---------- helpers ----------

    private static async Task<ApiFactory> DatabaseFactoryAsync(RecordingEmailSender sender, TimeProvider? clock = null) =>
        new(
            connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(),
            emailSender: sender,
            configureServices: clock is null ? null : services => services.AddSingleton(clock));

    private static string NewEmail() => $"qa.reset.{Guid.NewGuid():N}@example.com";

    private static async Task<SignedUpUser> SignUpAsync(HttpClient client)
    {
        var email = NewEmail();
        using var response = await client.PostAsJsonAsync(SignUpUrl, new { email, password = OldPassword, timeZoneId = "America/Chicago" });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var session = await ReadTokensAsync(response);

        // The user id is the "sub" claim of the access token, the same claim the API reads.
        var userId = new JsonWebToken(session.AccessToken).Subject;
        return new SignedUpUser(email, userId, session);
    }

    private static Task<HttpResponseMessage> ForgotAsync(HttpClient client, string email) =>
        client.PostAsJsonAsync(ForgotUrl, new { email });

    private static Task<HttpResponseMessage> CheckAsync(HttpClient client, string userId, string token) =>
        client.PostAsJsonAsync(CheckUrl, new { userId, token });

    private static Task<HttpResponseMessage> ResetAsync(HttpClient client, string userId, string token, string newPassword) =>
        client.PostAsJsonAsync(ResetUrl, new { userId, token, newPassword });

    private static async Task<HttpResponseMessage> GetMeAsync(HttpClient client, string accessToken)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, MeUrl);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        return await client.SendAsync(request);
    }

    private static async Task<Tokens> ReadTokensAsync(HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<Tokens>())!;

    private static async Task<ResetLink> RequestResetLinkAsync(HttpClient client, RecordingEmailSender sender, string email)
    {
        var before = ResetEmails(sender, email).Count;
        using var response = await ForgotAsync(client, email);
        await AssertAcceptedEmptyAsync(response);
        var emails = await WaitForResetEmailsAsync(sender, email, before + 1);
        return ParseResetLink(emails[^1]);
    }

    private static List<string> SerializedEmails(RecordingEmailSender sender, string recipient) =>
        [.. sender.Sent
            .Select(message => JsonSerializer.Serialize(message, message.GetType(), EmailJson))
            .Where(json => json.Contains($"\"{recipient}\"", StringComparison.OrdinalIgnoreCase))];

    private static List<string> ResetEmails(RecordingEmailSender sender, string recipient) =>
        [.. SerializedEmails(sender, recipient).Where(json => ResetLinkPattern().IsMatch(json))];

    private static List<string> ConfirmationEmails(RecordingEmailSender sender, string recipient) =>
        [.. SerializedEmails(sender, recipient).Where(json => !ResetLinkPattern().IsMatch(json) && AnyLinkPattern().IsMatch(json))];

    private static async Task<List<string>> WaitForResetEmailsAsync(RecordingEmailSender sender, string recipient, int count)
    {
        await WaitUntilAsync(() => ResetEmails(sender, recipient).Count >= count);
        var emails = ResetEmails(sender, recipient);
        Assert.True(emails.Count >= count, $"Expected {count} reset email(s) to {recipient}, got {emails.Count}.");
        return emails;
    }

    private static async Task<ResetLink> WaitForConfirmationLinkAsync(RecordingEmailSender sender, string recipient)
    {
        await WaitUntilAsync(() => ConfirmationEmails(sender, recipient).Count > 0);
        var email = Assert.Single(ConfirmationEmails(sender, recipient));
        var match = AnyLinkPattern().Match(email);
        return new ResetLink(WebUtility.UrlDecode(match.Groups["userId"].Value), WebUtility.UrlDecode(match.Groups["token"].Value));
    }

    private static async Task WaitUntilAsync(Func<bool> condition)
    {
        var deadline = DateTime.UtcNow + EmailWait;
        while (!condition() && DateTime.UtcNow < deadline)
        {
            await Task.Delay(50);
        }
    }

    /// <summary>Reads the link as a browser would: query values are URL-decoded.</summary>
    private static ResetLink ParseResetLink(string email)
    {
        var match = ResetLinkPattern().Match(email);
        Assert.True(match.Success, "The email has no https://app.example.com/reset-password?userId=…&token=… link.");
        return new ResetLink(WebUtility.UrlDecode(match.Groups["userId"].Value), WebUtility.UrlDecode(match.Groups["token"].Value));
    }

    private static string EditToken(string token)
    {
        var chars = token.ToCharArray();
        var i = chars.Length / 2;
        chars[i] = chars[i] == 'A' ? 'B' : 'A';
        return new string(chars);
    }

    private static async Task AssertAcceptedEmptyAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        Assert.Empty(await response.Content.ReadAsByteArrayAsync());
    }

    private static async Task AssertNoContentAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Empty(await response.Content.ReadAsByteArrayAsync());
    }

    private static async Task AssertResetLinkInvalidAsync(HttpResponseMessage response)
    {
        var problem = await AssertProblemAsync(response, HttpStatusCode.BadRequest);
        Assert.Equal(ResetLinkInvalid, problem.GetProperty("code").GetString());
    }

    /// <summary>D6: a problem body with a code and nothing else; no stack trace, type name or other system detail.</summary>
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

    private static async Task AssertAccountNotFoundAsync(HttpResponseMessage response)
    {
        var problem = await AssertProblemAsync(response, HttpStatusCode.BadRequest);
        Assert.Equal(AccountNotFound, problem.GetProperty("code").GetString());
        Assert.False(problem.TryGetProperty("errors", out _));
    }

    [GeneratedRegex(@"https://app\.example\.com/reset-password\?userId=(?<userId>[^&\s""<\\]+)&(?:amp;)?token=(?<token>[^&\s""<\\]+)")]
    private static partial Regex ResetLinkPattern();

    [GeneratedRegex(@"https://app\.example\.com/[a-z\-]+\?userId=(?<userId>[^&\s""<\\]+)&(?:amp;)?token=(?<token>[^&\s""<\\]+)")]
    private static partial Regex AnyLinkPattern();

    private sealed record SignedUpUser(string Email, string Id, Tokens Session);

    private sealed record ResetLink(string UserId, string Token);

    private sealed record Tokens(string AccessToken, string RefreshToken);
}