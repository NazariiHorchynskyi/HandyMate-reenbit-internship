using NSubstitute;

using ServiceProvider.Application.Auth;
using ServiceProvider.Application.Auth.ResendConfirmation;

namespace ServiceProvider.Application.Tests.Auth.ResendConfirmation;

public sealed class ResendConfirmationCommandHandlerTests
{
    private const string Email = "provider@example.com";

    private readonly IConfirmationEmailDispatcher _dispatcher = Substitute.For<IConfirmationEmailDispatcher>();
    private readonly ResendConfirmationCommandHandler _handler;

    public ResendConfirmationCommandHandlerTests()
    {
        _handler = new ResendConfirmationCommandHandler(_dispatcher);
    }

    [Fact]
    public async Task HandleAsync_ValidEmail_AsksTheDispatcherToSend()
    {
        await HandleAsync(Email);

        await _dispatcher.Received(1).SendAsync(Email, Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task HandleAsync_EmailWithSpaces_IsTrimmed()
    {
        await HandleAsync("  provider@example.com ");

        await _dispatcher.Received(1).SendAsync(Email, Arg.Any<CancellationToken>());
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("not-an-email")]
    [InlineData("John <provider@example.com>")]
    public async Task HandleAsync_InvalidEmail_DoesNothing(string email)
    {
        await HandleAsync(email);

        await _dispatcher.DidNotReceiveWithAnyArgs().SendAsync(default!, default);
    }

    [Fact]
    public async Task HandleAsync_MissingEmail_DoesNothing()
    {
        await _handler.HandleAsync(new ResendConfirmationCommand(null!), CancellationToken.None);

        await _dispatcher.DidNotReceiveWithAnyArgs().SendAsync(default!, default);
    }

    [Fact]
    public void Command_ToString_DoesNotContainTheEmail()
    {
        Assert.DoesNotContain(Email, new ResendConfirmationCommand(Email).ToString(), StringComparison.Ordinal);
    }

    private Task HandleAsync(string email) =>
        _handler.HandleAsync(new ResendConfirmationCommand(email), CancellationToken.None);
}