using NSubstitute;

using ServiceProvider.Application.Auth;
using ServiceProvider.Application.Auth.Sessions;
using ServiceProvider.Application.Auth.SignIn;

namespace ServiceProvider.Application.Tests.Auth.SignIn;

public sealed class SignInCommandHandlerTests
{
    private const string Email = "provider@example.com";
    private const string Password = "Password1";

    private static readonly DateTimeOffset UtcNow = new(2026, 11, 4, 12, 0, 0, TimeSpan.Zero);
    private static readonly AccountIds Account = new(Guid.NewGuid(), Guid.NewGuid());
    private static readonly AuthSession Session = new("access", UtcNow.AddHours(1), "refresh", UtcNow.AddDays(7));

    private readonly IAccountService _accountService = Substitute.For<IAccountService>();
    private readonly ISessionIssuer _sessionIssuer = Substitute.For<ISessionIssuer>();
    private readonly SignInCommandHandler _handler;

    public SignInCommandHandlerTests()
    {
        _accountService.FindByCredentialsAsync(Email, Password, Arg.Any<CancellationToken>()).Returns(Account);
        _sessionIssuer
            .IssueAsync(Arg.Any<Guid>(), Arg.Any<Guid>(), Arg.Any<Guid?>(), Arg.Any<CancellationToken>())
            .Returns(Session);

        _handler = new SignInCommandHandler(_accountService, _sessionIssuer);
    }

    [Fact]
    public async Task Right_email_and_password_start_a_new_session()
    {
        var result = await HandleAsync(Email, Password);

        Assert.True(result.Succeeded);
        Assert.Same(Session, result.Session);
        Assert.Null(result.ErrorCode);
        // A new sign-in: a new token family.
        await _sessionIssuer.Received(1).IssueAsync(Account.UserId, Account.ProviderId, null, Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Email_is_trimmed()
    {
        var result = await HandleAsync("  provider@example.com ", Password);

        Assert.True(result.Succeeded);
    }

    [Fact]
    public async Task Wrong_email_or_password_returns_invalid_credentials_and_issues_nothing()
    {
        // The account service returns null for both an unknown email and a wrong password.
        var result = await HandleAsync(Email, "Wrong-password1");

        Assert.False(result.Succeeded);
        Assert.Equal(AuthErrorCodes.InvalidCredentials, result.ErrorCode);
        await _sessionIssuer.DidNotReceiveWithAnyArgs().IssueAsync(default, default, default, default);
    }

    [Theory]
    [InlineData("", Password)]
    [InlineData("   ", Password)]
    [InlineData(Email, "")]
    public async Task Empty_input_returns_invalid_credentials_without_a_database_call(string email, string password)
    {
        var result = await HandleAsync(email, password);

        Assert.Equal(AuthErrorCodes.InvalidCredentials, result.ErrorCode);
        await _accountService.DidNotReceiveWithAnyArgs().FindByCredentialsAsync(default!, default!, default);
    }

    [Fact]
    public async Task Too_long_input_returns_invalid_credentials_without_a_database_call()
    {
        var longEmail = new string('a', 250) + "@x.com1";
        var longPassword = "A1" + new string('a', PasswordPolicy.MaxLength);

        Assert.Equal(AuthErrorCodes.InvalidCredentials, (await HandleAsync(longEmail, Password)).ErrorCode);
        Assert.Equal(AuthErrorCodes.InvalidCredentials, (await HandleAsync(Email, longPassword)).ErrorCode);
        await _accountService.DidNotReceiveWithAnyArgs().FindByCredentialsAsync(default!, default!, default);
    }

    [Fact]
    public void Command_ToString_contains_neither_email_nor_password()
    {
        var text = new SignInCommand(Email, Password).ToString();

        Assert.DoesNotContain(Email, text, StringComparison.Ordinal);
        Assert.DoesNotContain(Password, text, StringComparison.Ordinal);
    }

    private Task<AuthSessionResult> HandleAsync(string email, string password) =>
        _handler.HandleAsync(new SignInCommand(email, password), CancellationToken.None);
}