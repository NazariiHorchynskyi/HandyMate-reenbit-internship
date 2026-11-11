using NSubstitute;

using ServiceProvider.Application.Auth;
using ServiceProvider.Application.Auth.ResendConfirmation;

namespace ServiceProvider.Application.Tests.Auth.ResendConfirmation;

public sealed class ResendConfirmationCommandHandlerTests
{
    private const string Email = "provider@example.com";

    private static readonly Guid UserId = Guid.Parse("0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4d");

    private readonly IAccountService _accountService = Substitute.For<IAccountService>();
    private readonly IConfirmationEmailDispatcher _dispatcher = Substitute.For<IConfirmationEmailDispatcher>();
    private readonly ResendConfirmationCommandHandler _handler;

    public ResendConfirmationCommandHandlerTests()
    {
        _handler = new ResendConfirmationCommandHandler(_accountService, _dispatcher);
    }

    [Fact]
    public async Task HandleAsync_UnconfirmedUser_SendsToTheEmailOfThatUser()
    {
        GivenAccount(new AccountEmail(Email, EmailConfirmed: false));

        await HandleAsync();

        await _accountService.Received(1).FindEmailAsync(UserId, Arg.Any<CancellationToken>());
        await _dispatcher.Received(1).SendAsync(Email, Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task HandleAsync_ConfirmedUser_SendsNothing()
    {
        GivenAccount(new AccountEmail(Email, EmailConfirmed: true));

        await HandleAsync();

        await _dispatcher.DidNotReceiveWithAnyArgs().SendAsync(default!, default);
    }

    [Fact]
    public async Task HandleAsync_DeletedUser_SendsNothing()
    {
        GivenAccount(null);

        await HandleAsync();

        await _dispatcher.DidNotReceiveWithAnyArgs().SendAsync(default!, default);
    }

    private void GivenAccount(AccountEmail? account) =>
        _accountService.FindEmailAsync(UserId, Arg.Any<CancellationToken>()).Returns(account);

    private Task HandleAsync() =>
        _handler.HandleAsync(new ResendConfirmationCommand(UserId), CancellationToken.None);
}