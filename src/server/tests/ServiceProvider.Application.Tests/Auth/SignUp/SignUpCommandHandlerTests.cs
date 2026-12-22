using NSubstitute;

using ServiceProvider.Application.Auth;
using ServiceProvider.Application.Auth.Sessions;
using ServiceProvider.Application.Auth.SignUp;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Application.Tests.Auth.SignUp;

public sealed class SignUpCommandHandlerTests
{
    private const string Email = "provider@example.com";
    private const string Password = "Password1";
    private const string TimeZoneId = "America/Chicago";

    private static readonly DateTimeOffset UtcNow = new(2026, 11, 3, 14, 30, 0, TimeSpan.Zero);
    private static readonly AuthSession Session = new("signed.jwt.token", UtcNow.AddHours(1), "refresh-token", UtcNow.AddDays(7));

    private readonly IAccountService _accountService = Substitute.For<IAccountService>();
    private readonly ISessionIssuer _sessionIssuer = Substitute.For<ISessionIssuer>();
    private readonly IConfirmationEmailDispatcher _confirmationEmails = Substitute.For<IConfirmationEmailDispatcher>();
    private readonly ListLogger<SignUpCommandHandler> _logger = new();
    private readonly SignUpCommandHandler _handler;

    public SignUpCommandHandlerTests()
    {
        _accountService
            .CreateAsync(Arg.Any<string>(), Arg.Any<string>(), Arg.Any<Provider>(), Arg.Any<CancellationToken>())
            .Returns(CreateAccountResult.Created);
        _sessionIssuer
            .IssueAsync(Arg.Any<Guid>(), Arg.Any<Guid>(), Arg.Any<Guid?>(), Arg.Any<CancellationToken>())
            .Returns(Session);

        _handler = new SignUpCommandHandler(_accountService, _sessionIssuer, _confirmationEmails, new FixedTimeProvider(UtcNow), _logger);
    }

    [Fact]
    public async Task HandleAsync_ValidRequest_CreatesAccountWithTrialStartAndTimeZone()
    {
        var result = await HandleAsync(new SignUpCommand(Email, Password, TimeZoneId));

        Assert.True(result.Succeeded);
        var provider = CreatedProvider();
        Assert.Equal(UtcNow, provider.TrialStartedAt);
        Assert.Equal(TimeZoneId, provider.TimeZoneId);
        Assert.NotEqual(Guid.Empty, provider.UserId);
        await _accountService.Received(1).CreateAsync(Email, Password, provider, Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task HandleAsync_ValidRequest_StartsTheProfileEmailWithTheTrimmedSignInEmail()
    {
        await HandleAsync(new SignUpCommand("  provider@example.com ", Password, TimeZoneId));

        Assert.Equal(Email, CreatedProvider().ProfileEmail);
    }

    [Theory]
    [InlineData(254, true)]
    [InlineData(255, false)]
    [InlineData(256, false)]
    public async Task HandleAsync_OnlyAnEmailThatFitsTheProfileColumnStartsTheProfileEmail_AndSignUpStillSucceeds(int length, bool copied)
    {
        var email = new string('a', length - "@example.com".Length) + "@example.com";

        var result = await HandleAsync(new SignUpCommand(email, Password, TimeZoneId));

        Assert.True(result.Succeeded);
        Assert.Equal(copied ? email : null, CreatedProvider().ProfileEmail);
        await _accountService.Received(1).CreateAsync(email, Password, Arg.Any<Provider>(), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task HandleAsync_WhenPreparingTheEmailFailsUnexpectedly_StillSignsInAndLogsWithoutPersonalData()
    {
        _confirmationEmails
            .SendAsync(Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns<Task>(_ => throw new InvalidOperationException($"key vault refused {Email} token=secret-token"));

        var result = await HandleAsync(new SignUpCommand(Email, Password, TimeZoneId));

        Assert.True(result.Succeeded);
        Assert.Same(Session, result.Response);
        Assert.Contains("could not be prepared", _logger.Text, StringComparison.Ordinal);
        Assert.Contains(CreatedProvider().UserId.ToString(), _logger.Text, StringComparison.Ordinal);
        Assert.DoesNotContain(Email, _logger.Text, StringComparison.Ordinal);
        Assert.DoesNotContain("secret-token", _logger.Text, StringComparison.Ordinal);
    }

    [Fact]
    public async Task HandleAsync_WhenTheRequestIsCancelledWhileSending_DoesNotSwallowIt()
    {
        _confirmationEmails
            .SendAsync(Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns<Task>(_ => throw new OperationCanceledException());

        await Assert.ThrowsAsync<OperationCanceledException>(() => HandleAsync(new SignUpCommand(Email, Password, TimeZoneId)));
    }

    [Fact]
    public async Task HandleAsync_ValidRequest_SignsInWithANewSessionForUserAndProvider()
    {
        var result = await HandleAsync(new SignUpCommand(Email, Password, TimeZoneId));

        var provider = CreatedProvider();
        // A new sign-in: no family yet (familyId null), the same path as sign-in.
        await _sessionIssuer.Received(1).IssueAsync(provider.UserId, provider.Id, null, Arg.Any<CancellationToken>());
        Assert.Same(Session, result.Response);
        Assert.Empty(result.Errors);
    }

    [Fact]
    public async Task HandleAsync_ValidRequest_SendsTheConfirmationLinkAfterTheAccountIsSaved()
    {
        await HandleAsync(new SignUpCommand("  provider@example.com ", Password, TimeZoneId));

        // The trimmed address, and only after the account exists (the link looks the account up).
        Received.InOrder(() =>
        {
            _accountService.CreateAsync(Email, Password, Arg.Any<Provider>(), Arg.Any<CancellationToken>());
            _confirmationEmails.SendAsync(Email, Arg.Any<CancellationToken>());
        });
    }

    [Fact]
    public async Task HandleAsync_EmailTaken_SendsNoEmail()
    {
        _accountService
            .CreateAsync(Arg.Any<string>(), Arg.Any<string>(), Arg.Any<Provider>(), Arg.Any<CancellationToken>())
            .Returns(CreateAccountResult.EmailTaken);

        await HandleAsync(new SignUpCommand(Email, Password, TimeZoneId));

        // D6: sending to the owner of a taken address would show that it is registered.
        await _confirmationEmails.DidNotReceiveWithAnyArgs().SendAsync(default!, default);
    }

    [Fact]
    public async Task HandleAsync_PasswordRejectedByIdentity_SendsNoEmail()
    {
        _accountService
            .CreateAsync(Arg.Any<string>(), Arg.Any<string>(), Arg.Any<Provider>(), Arg.Any<CancellationToken>())
            .Returns(CreateAccountResult.PasswordRejected);

        await HandleAsync(new SignUpCommand(Email, Password, TimeZoneId));

        await _confirmationEmails.DidNotReceiveWithAnyArgs().SendAsync(default!, default);
    }

    [Fact]
    public async Task HandleAsync_EmailWithSpaces_IsTrimmed()
    {
        await HandleAsync(new SignUpCommand("  provider@example.com ", Password, TimeZoneId));

        await _accountService.Received(1)
            .CreateAsync(Email, Password, Arg.Any<Provider>(), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task HandleAsync_EmailTaken_ReturnsGenericErrorWithoutToken()
    {
        _accountService
            .CreateAsync(Arg.Any<string>(), Arg.Any<string>(), Arg.Any<Provider>(), Arg.Any<CancellationToken>())
            .Returns(CreateAccountResult.EmailTaken);

        var result = await HandleAsync(new SignUpCommand(Email, Password, TimeZoneId));

        Assert.False(result.Succeeded);
        Assert.Null(result.Response);
        // D6: no field and no "already registered" code, only the generic one.
        Assert.Equal(new SignUpError(AuthErrorCodes.SignUpFailed), Assert.Single(result.Errors));
        await _sessionIssuer.DidNotReceiveWithAnyArgs().IssueAsync(default, default, default, default);
    }

    [Fact]
    public async Task HandleAsync_PasswordRejectedByIdentity_ReturnsPasswordTooWeak()
    {
        _accountService
            .CreateAsync(Arg.Any<string>(), Arg.Any<string>(), Arg.Any<Provider>(), Arg.Any<CancellationToken>())
            .Returns(CreateAccountResult.PasswordRejected);

        var result = await HandleAsync(new SignUpCommand(Email, Password, TimeZoneId));

        Assert.Equal(
            new SignUpError(AuthErrorCodes.PasswordTooWeak, nameof(SignUpCommand.Password)),
            Assert.Single(result.Errors));
        await _sessionIssuer.DidNotReceiveWithAnyArgs().IssueAsync(default, default, default, default);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("not-an-email")]
    [InlineData("provider@")]
    [InlineData("John <provider@example.com>")]
    [InlineData("pro vider@example.com")]
    public async Task HandleAsync_InvalidEmail_ReturnsEmailInvalid_AndCreatesNothing(string email)
    {
        var result = await HandleAsync(new SignUpCommand(email, Password, TimeZoneId));

        Assert.Equal(
            new SignUpError(AuthErrorCodes.EmailInvalid, nameof(SignUpCommand.Email)),
            Assert.Single(result.Errors));
        await AssertNothingCreatedAsync();
    }

    [Fact]
    public async Task HandleAsync_EmailLongerThan256_ReturnsEmailInvalid()
    {
        var email = new string('a', SignUpCommandHandler.EmailMaxLength - "@example.com".Length + 1) + "@example.com";

        var result = await HandleAsync(new SignUpCommand(email, Password, TimeZoneId));

        Assert.Equal(AuthErrorCodes.EmailInvalid, Assert.Single(result.Errors).Code);
    }

    [Theory]
    [InlineData("Short1A")]
    [InlineData("password1")]
    [InlineData("Password")]
    public async Task HandleAsync_WeakPassword_ReturnsPasswordTooWeak_AndCreatesNothing(string password)
    {
        var result = await HandleAsync(new SignUpCommand(Email, password, TimeZoneId));

        Assert.Equal(
            new SignUpError(AuthErrorCodes.PasswordTooWeak, nameof(SignUpCommand.Password)),
            Assert.Single(result.Errors));
        await AssertNothingCreatedAsync();
    }

    [Fact]
    public async Task HandleAsync_InvalidEmailAndWeakPassword_ReturnsBothErrors()
    {
        var result = await HandleAsync(new SignUpCommand("not-an-email", "weak", TimeZoneId));

        Assert.Equal(
            [AuthErrorCodes.EmailInvalid, AuthErrorCodes.PasswordTooWeak],
            result.Errors.Select(e => e.Code));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("Mars/Olympus_Mons")]
    [InlineData("Eastern Standard Time")] // a Windows id, not IANA
    [InlineData("Pacific Standard Time")]
    [InlineData("Europe/London")]
    [InlineData("Europe/Kyiv")]
    public async Task HandleAsync_MissingUnknownOrForeignTimeZone_StoresDefault(string? timeZoneId)
    {
        await HandleAsync(new SignUpCommand(Email, Password, timeZoneId));

        Assert.Equal(SignUpCommandHandler.DefaultTimeZoneId, CreatedProvider().TimeZoneId);
    }

    [Theory]
    [InlineData("America/Los_Angeles", "America/Los_Angeles")]
    [InlineData("Pacific/Honolulu", "Pacific/Honolulu")]
    [InlineData("America/Boise", "America/Denver")]
    [InlineData("America/Detroit", "America/New_York")]
    public async Task HandleAsync_UsTimeZone_StoresTheListedZone(string timeZoneId, string expected)
    {
        await HandleAsync(new SignUpCommand(Email, Password, timeZoneId));

        Assert.Equal(expected, CreatedProvider().TimeZoneId);
    }

    [Fact]
    public void Command_ToString_DoesNotContainPassword()
    {
        var command = new SignUpCommand(Email, Password, TimeZoneId);

        Assert.DoesNotContain(Password, command.ToString(), StringComparison.Ordinal);
    }

    private Task<SignUpResult> HandleAsync(SignUpCommand command) =>
        _handler.HandleAsync(command, CancellationToken.None);

    private Provider CreatedProvider()
    {
        var call = Assert.Single(_accountService.ReceivedCalls());
        return Assert.IsType<Provider>(call.GetArguments()[2]);
    }

    private async Task AssertNothingCreatedAsync()
    {
        await _accountService.DidNotReceiveWithAnyArgs().CreateAsync(default!, default!, default!, default);
        await _confirmationEmails.DidNotReceiveWithAnyArgs().SendAsync(default!, default);
        await _sessionIssuer.DidNotReceiveWithAnyArgs().IssueAsync(default, default, default, default);
    }
}