using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Application.Auth;
using ServiceProvider.Application.Email;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// <c>POST /api/auth/change-password</c> (Story 1.9, 1.9-T1). The database tests run on the test SQL Server container
/// (<see cref="SqlServerTestDatabase"/>).
/// </summary>
public sealed class ChangePasswordTests
{
    private const string SignUpUrl = "/api/auth/sign-up";
    private const string SignInUrl = "/api/auth/sign-in";
    private const string RefreshUrl = "/api/auth/refresh";
    private const string ChangeUrl = "/api/auth/change-password";
    private const string MeUrl = "/api/me";
    private const string Password = "Password1";
    private const string NewPassword = "NewPassword2";

    private static readonly TimeSpan EmailTimeout = TimeSpan.FromSeconds(10);

    [Fact]
    public async Task Without_a_token_returns_401_unauthorized()
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();

        using var response = await client.PostAsJsonAsync(ChangeUrl, new { currentPassword = Password, newPassword = NewPassword });

        await AssertProblemAsync(response, ErrorCodes.Unauthorized, HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task With_an_invalid_token_returns_401_unauthorized()
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", "not-a-jwt");

        using var response = await client.PostAsJsonAsync(ChangeUrl, new { currentPassword = Password, newPassword = NewPassword });

        await AssertProblemAsync(response, ErrorCodes.Unauthorized, HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Empty_current_and_weak_new_password_return_every_field_error_at_once_without_a_database()
    {
        using var factory = ApiFactory.Shared();
        using var client = SignedInClient(factory);

        using var response = await client.PostAsJsonAsync(ChangeUrl, new { currentPassword = "", newPassword = "abc" });

        var problem = await AssertProblemAsync(response, ErrorCodes.ValidationFailed);
        Assert.Equal(
            [("currentPassword", ErrorCodes.CurrentPasswordWrong), ("newPassword", ErrorCodes.PasswordTooWeak)],
            FieldErrors(problem));
    }

    [Fact]
    public async Task Missing_body_values_are_field_errors_too()
    {
        using var factory = ApiFactory.Shared();
        using var client = SignedInClient(factory);

        using var response = await client.PostAsJsonAsync(ChangeUrl, new { });

        var problem = await AssertProblemAsync(response, ErrorCodes.ValidationFailed);
        Assert.Equal(
            [("currentPassword", ErrorCodes.CurrentPasswordWrong), ("newPassword", ErrorCodes.PasswordTooWeak)],
            FieldErrors(problem));
    }

    [Fact]
    public async Task New_password_equal_to_the_current_one_returns_password_unchanged_without_a_database()
    {
        using var factory = ApiFactory.Shared();
        using var client = SignedInClient(factory);

        using var response = await client.PostAsJsonAsync(ChangeUrl, new { currentPassword = Password, newPassword = Password });

        var problem = await AssertProblemAsync(response, ErrorCodes.ValidationFailed);
        Assert.Equal([("newPassword", ErrorCodes.PasswordUnchanged)], FieldErrors(problem));
    }

    [Fact]
    public async Task Over_the_limit_returns_429_and_the_limit_is_separate_from_the_others()
    {
        using var factory = new ApiFactory(settings: new Dictionary<string, string?>
        {
            ["RateLimiting:ChangePassword:PermitLimit"] = "2",
            ["RateLimiting:ResetPassword:PermitLimit"] = "1",
        });
        using var client = SignedInClient(factory);

        for (var attempt = 0; attempt < 2; attempt++)
        {
            using var allowed = await client.PostAsJsonAsync(ChangeUrl, new { currentPassword = "", newPassword = "abc" });
            Assert.Equal(HttpStatusCode.BadRequest, allowed.StatusCode);
        }

        using var response = await client.PostAsJsonAsync(ChangeUrl, new { currentPassword = "", newPassword = "abc" });
        using var reset = await client.PostAsJsonAsync("/api/auth/reset-password/check", new { userId = "x", token = "y" });

        await AssertProblemAsync(response, ErrorCodes.RateLimitExceeded, HttpStatusCode.TooManyRequests);
        Assert.NotNull(response.Headers.RetryAfter?.Delta);
        // Not 429: its own counter.
        Assert.Equal(HttpStatusCode.BadRequest, reset.StatusCode);
    }

    [Fact]
    public async Task Default_limit_is_10_per_15_minutes()
    {
        using var factory = new ApiFactory();
        using var client = SignedInClient(factory);

        for (var attempt = 0; attempt < 10; attempt++)
        {
            using var allowed = await client.PostAsJsonAsync(ChangeUrl, new { currentPassword = "", newPassword = "abc" });
            Assert.Equal(HttpStatusCode.BadRequest, allowed.StatusCode);
        }

        using var eleventh = await client.PostAsJsonAsync(ChangeUrl, new { currentPassword = "", newPassword = "abc" });

        Assert.Equal(HttpStatusCode.TooManyRequests, eleventh.StatusCode);
    }

    [Fact]
    public async Task The_endpoint_and_its_codes_are_in_the_openapi_document()
    {
        using var factory = new ApiFactory("Development");
        using var client = factory.CreateClient();

        var document = await client.GetStringAsync(new Uri("/openapi/v1.json", UriKind.Relative), CancellationToken.None);

        Assert.Contains("\"/api/auth/change-password\"", document, StringComparison.Ordinal);
        Assert.Contains("\"ChangePassword\"", document, StringComparison.Ordinal);
        Assert.Contains(ErrorCodes.CurrentPasswordWrong, document, StringComparison.Ordinal);
        Assert.Contains(ErrorCodes.PasswordUnchanged, document, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Change_gives_a_new_session_ends_the_others_and_only_the_new_password_works()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var (email, signUpSession) = await SignUpAsync(client);
        var otherDevice = await SignInAsync(client, email, Password);

        using var change = await ChangeAsync(client, signUpSession.AccessToken, Password, NewPassword);

        Assert.Equal(HttpStatusCode.OK, change.StatusCode);
        Assert.True(change.Headers.CacheControl?.NoStore);
        var session = (await change.Content.ReadFromJsonAsync<Session>())!;
        Assert.False(string.IsNullOrEmpty(session.AccessToken));

        // Old password fails, new one works.
        using var oldPassword = await client.PostAsJsonAsync(SignInUrl, new { email, password = Password });
        await AssertProblemAsync(oldPassword, ErrorCodes.InvalidCredentials, HttpStatusCode.Unauthorized);
        using var newPassword = await client.PostAsJsonAsync(SignInUrl, new { email, password = NewPassword });
        Assert.Equal(HttpStatusCode.OK, newPassword.StatusCode);

        // Every refresh token from before the change is rejected, this device's too; the new session's token works.
        foreach (var old in new[] { signUpSession, otherDevice })
        {
            using var refresh = await client.PostAsJsonAsync(RefreshUrl, new { refreshToken = old.RefreshToken });
            await AssertProblemAsync(refresh, ErrorCodes.RefreshTokenInvalid, HttpStatusCode.Unauthorized);
        }

        using var refreshNew = await client.PostAsJsonAsync(RefreshUrl, new { refreshToken = session.RefreshToken });
        Assert.Equal(HttpStatusCode.OK, refreshNew.StatusCode);

        // The new access token works for the next change.
        using var again = await ChangeAsync(client, session.AccessToken, NewPassword, "Another3Password");
        Assert.Equal(HttpStatusCode.OK, again.StatusCode);
    }

    [Fact]
    public async Task Change_rejects_the_access_token_of_the_other_device_at_once_and_this_device_goes_on_working()
    {
        // BUG-025: the other device kept working until its access token expired, up to 1 hour.
        using var factory = await DatabaseFactoryAsync(new RecordingEmailSender());
        using var client = factory.CreateClient();
        var (email, signUpSession) = await SignUpAsync(client);
        var otherDevice = await SignInAsync(client, email, Password);
        using (var before = await GetMeAsync(client, otherDevice.AccessToken))
        {
            Assert.Equal(HttpStatusCode.OK, before.StatusCode);
        }

        using var change = await ChangeAsync(client, signUpSession.AccessToken, Password, NewPassword);
        Assert.Equal(HttpStatusCode.OK, change.StatusCode);
        var newSession = (await change.Content.ReadFromJsonAsync<Session>())!;

        using var thisDevice = await GetMeAsync(client, newSession.AccessToken);
        using var other = await GetMeAsync(client, otherDevice.AccessToken);

        Assert.Equal(HttpStatusCode.OK, thisDevice.StatusCode);
        await AssertProblemAsync(other, ErrorCodes.Unauthorized, HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Change_sends_one_notice_to_the_stored_address()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var (email, session) = await SignUpAsync(client);

        using var change = await ChangeAsync(client, session.AccessToken, Password, NewPassword);

        Assert.Equal(HttpStatusCode.OK, change.StatusCode);
        var notice = await WaitForChangedEmailAsync(sender, 1);
        Assert.Equal(email, notice.To);
        Assert.Contains("https://app.example.com/reset-password", notice.PlainTextBody, StringComparison.Ordinal);
        await Task.Delay(TimeSpan.FromMilliseconds(300));
        Assert.Single(ChangedEmails(sender));
    }

    [Fact]
    public async Task Wrong_current_password_returns_the_field_error_changes_nothing_and_sends_no_notice()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var (email, session) = await SignUpAsync(client);

        using var change = await ChangeAsync(client, session.AccessToken, "Wrong1Password", NewPassword);

        var problem = await AssertProblemAsync(change, ErrorCodes.ValidationFailed);
        Assert.Equal([("currentPassword", ErrorCodes.CurrentPasswordWrong)], FieldErrors(problem));

        // The password and the session stay.
        using var signIn = await client.PostAsJsonAsync(SignInUrl, new { email, password = Password });
        Assert.Equal(HttpStatusCode.OK, signIn.StatusCode);
        using var refresh = await client.PostAsJsonAsync(RefreshUrl, new { refreshToken = session.RefreshToken });
        Assert.Equal(HttpStatusCode.OK, refresh.StatusCode);
        await Task.Delay(TimeSpan.FromMilliseconds(300));
        Assert.Empty(ChangedEmails(sender));
    }

    [Fact]
    public async Task User_that_no_longer_exists_returns_401_unauthorized()
    {
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender);
        using var client = factory.CreateClient();
        var token = factory.Services.GetRequiredService<ITokenService>().IssueAccessToken(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid()).Token;

        using var change = await ChangeAsync(client, token, Password, NewPassword);

        await AssertProblemAsync(change, ErrorCodes.Unauthorized, HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Logs_contain_no_email_or_password()
    {
        var logs = new RecordingLoggerProvider();
        var sender = new RecordingEmailSender();
        using var factory = await DatabaseFactoryAsync(sender, logs);
        using var client = factory.CreateClient();
        var (email, session) = await SignUpAsync(client);

        using var wrong = await ChangeAsync(client, session.AccessToken, "Wrong1Password", NewPassword);
        using var weak = await ChangeAsync(client, session.AccessToken, Password, "weakpassword");
        using var change = await ChangeAsync(client, session.AccessToken, Password, NewPassword);
        Assert.Equal(HttpStatusCode.OK, change.StatusCode);
        await WaitForChangedEmailAsync(sender, 1);

        var text = logs.Text;
        Assert.NotEmpty(text);
        Assert.DoesNotContain(email, text, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain(Password, text, StringComparison.Ordinal);
        Assert.DoesNotContain("Wrong1Password", text, StringComparison.Ordinal);
        Assert.DoesNotContain("weakpassword", text, StringComparison.Ordinal);
        Assert.DoesNotContain(NewPassword, text, StringComparison.Ordinal);
    }

    private static HttpClient SignedInClient(ApiFactory factory)
    {
        var token = factory.Services.GetRequiredService<ITokenService>().IssueAccessToken(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid()).Token;
        var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client;
    }

    private static async Task<ApiFactory> DatabaseFactoryAsync(RecordingEmailSender sender, RecordingLoggerProvider? logs = null) =>
        new(
            connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(),
            emailSender: sender,
            configureServices: logs is null
                ? null
                : services =>
                {
                    services.AddSingleton<ILoggerProvider>(logs);
                    services.Configure<LoggerFilterOptions>(options => options.MinLevel = LogLevel.Debug);
                });

    private static async Task<(string Email, Session Session)> SignUpAsync(HttpClient client)
    {
        var email = $"change.{Guid.NewGuid():N}@example.com";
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

    private static async Task<HttpResponseMessage> ChangeAsync(
        HttpClient client, string accessToken, string currentPassword, string newPassword)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, ChangeUrl)
        {
            Content = JsonContent.Create(new { currentPassword, newPassword }),
        };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        return await client.SendAsync(request);
    }

    private static async Task<HttpResponseMessage> GetMeAsync(HttpClient client, string accessToken)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, MeUrl);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        return await client.SendAsync(request);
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

    private static (string Field, string Code)[] FieldErrors(JsonElement problem) =>
        problem.GetProperty("errors").EnumerateArray()
            .Select(error => (error.GetProperty("field").GetString()!, error.GetProperty("code").GetString()!))
            .ToArray();

    private static async Task<JsonElement> AssertProblemAsync(
        HttpResponseMessage response, string code, HttpStatusCode status = HttpStatusCode.BadRequest)
    {
        Assert.Equal(status, response.StatusCode);
        Assert.Equal(ApiProblems.ContentType, response.Content.Headers.ContentType?.MediaType);

        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(code, json.RootElement.GetProperty("code").GetString());
        return json.RootElement.Clone();
    }

    private sealed record Session(string AccessToken, string RefreshToken);
}