using NSubstitute;

using ServiceProvider.Application.Auth;
using ServiceProvider.Application.Auth.PasswordReset;

namespace ServiceProvider.Application.Tests.Auth.PasswordReset;

public sealed class CheckResetLinkCommandHandlerTests
{
    private const string Token = "secret+token/value==";

    private static readonly Guid UserId = Guid.Parse("0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4d");

    private readonly IAccountService _accountService = Substitute.For<IAccountService>();
    private readonly CheckResetLinkCommandHandler _handler;

    public CheckResetLinkCommandHandlerTests()
    {
        _handler = new CheckResetLinkCommandHandler(_accountService);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task Well_formed_link_returns_what_the_account_service_says(bool valid)
    {
        _accountService.IsPasswordResetTokenValidAsync(UserId, Token, Arg.Any<CancellationToken>()).Returns(valid);

        var result = await _handler.HandleAsync(new CheckResetLinkCommand(UserId.ToString(), Token), CancellationToken.None);

        Assert.Equal(valid, result);
    }

    [Theory]
    [InlineData("not-a-guid", Token)]
    [InlineData("00000000-0000-0000-0000-000000000000", Token)]
    [InlineData("0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4d", "")]
    [InlineData("0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4d", "  ")]
    public async Task Malformed_link_is_invalid_without_a_lookup(string userId, string token)
    {
        var result = await _handler.HandleAsync(new CheckResetLinkCommand(userId, token), CancellationToken.None);

        Assert.False(result);
        await _accountService.DidNotReceiveWithAnyArgs().IsPasswordResetTokenValidAsync(default, default!, default);
    }

    [Fact]
    public void Command_ToString_does_not_contain_the_token()
    {
        Assert.DoesNotContain(Token, new CheckResetLinkCommand(UserId.ToString(), Token).ToString(), StringComparison.Ordinal);
    }
}