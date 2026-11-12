using NSubstitute;

using ServiceProvider.Application.Auth;
using ServiceProvider.Application.Auth.GetMe;

namespace ServiceProvider.Application.Tests.Auth.GetMe;

public sealed class GetMeQueryHandlerTests
{
    private const string Email = "provider@example.com";

    private static readonly Guid UserId = Guid.Parse("0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4d");
    private static readonly Guid ProviderId = Guid.Parse("0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4e");

    private readonly IAccountService _accountService = Substitute.For<IAccountService>();
    private readonly GetMeQueryHandler _handler;

    public GetMeQueryHandlerTests()
    {
        _handler = new GetMeQueryHandler(_accountService);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task HandleAsync_ExistingUser_ReturnsTheEmailWhetherItIsVerifiedAndTheProviderId(bool confirmed)
    {
        _accountService.FindEmailAsync(UserId, Arg.Any<CancellationToken>()).Returns(new AccountEmail(Email, confirmed));

        var result = await _handler.HandleAsync(new GetMeQuery(UserId, ProviderId), CancellationToken.None);

        Assert.Equal(new GetMeResult(Email, confirmed, ProviderId), result);
    }

    [Fact]
    public async Task HandleAsync_DeletedUser_ReturnsNull()
    {
        _accountService.FindEmailAsync(UserId, Arg.Any<CancellationToken>()).Returns((AccountEmail?)null);

        var result = await _handler.HandleAsync(new GetMeQuery(UserId, ProviderId), CancellationToken.None);

        Assert.Null(result);
    }

    [Fact]
    public void Result_ToString_DoesNotContainTheEmail()
    {
        Assert.DoesNotContain(Email, new GetMeResult(Email, EmailVerified: false, ProviderId).ToString(), StringComparison.Ordinal);
    }
}