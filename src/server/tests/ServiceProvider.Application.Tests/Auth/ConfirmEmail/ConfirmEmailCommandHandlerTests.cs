using NSubstitute;

using ServiceProvider.Application.Auth;
using ServiceProvider.Application.Auth.ConfirmEmail;

namespace ServiceProvider.Application.Tests.Auth.ConfirmEmail;

public sealed class ConfirmEmailCommandHandlerTests
{
    private const string Token = "secret+token/value==";

    private static readonly Guid UserId = Guid.Parse("0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4d");

    private readonly IEmailConfirmationService _confirmationService = Substitute.For<IEmailConfirmationService>();
    private readonly ConfirmEmailCommandHandler _handler;

    public ConfirmEmailCommandHandlerTests()
    {
        _handler = new ConfirmEmailCommandHandler(_confirmationService);
    }

    [Fact]
    public async Task HandleAsync_ValidLink_Succeeds()
    {
        _confirmationService.ConfirmAsync(UserId, Token, Arg.Any<CancellationToken>()).Returns(true);

        var result = await _handler.HandleAsync(new ConfirmEmailCommand(UserId.ToString(), Token), CancellationToken.None);

        Assert.True(result.Succeeded);
        Assert.Null(result.ErrorCode);
    }

    [Fact]
    public async Task HandleAsync_ServiceRejectsTheToken_ReturnsLinkInvalid()
    {
        _confirmationService.ConfirmAsync(Arg.Any<Guid>(), Arg.Any<string>(), Arg.Any<CancellationToken>()).Returns(false);

        var result = await _handler.HandleAsync(new ConfirmEmailCommand(UserId.ToString(), Token), CancellationToken.None);

        Assert.False(result.Succeeded);
        Assert.Equal(AuthErrorCodes.ConfirmationLinkInvalid, result.ErrorCode);
    }

    [Theory]
    [InlineData("", Token)]
    [InlineData("not-a-guid", Token)]
    [InlineData("00000000-0000-0000-0000-000000000000", Token)]
    [InlineData("0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4d", "")]
    [InlineData("0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4d", "   ")]
    public async Task HandleAsync_MissingOrMalformedValues_ReturnsLinkInvalidWithoutCallingTheService(string userId, string token)
    {
        var result = await _handler.HandleAsync(new ConfirmEmailCommand(userId, token), CancellationToken.None);

        Assert.Equal(AuthErrorCodes.ConfirmationLinkInvalid, result.ErrorCode);
        await _confirmationService.DidNotReceiveWithAnyArgs().ConfirmAsync(default, default!, default);
    }

    [Fact]
    public void Command_ToString_DoesNotContainTheToken()
    {
        Assert.DoesNotContain(Token, new ConfirmEmailCommand(UserId.ToString(), Token).ToString(), StringComparison.Ordinal);
    }
}