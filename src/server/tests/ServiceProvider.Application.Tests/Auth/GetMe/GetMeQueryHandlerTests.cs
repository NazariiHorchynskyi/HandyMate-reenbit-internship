using System.Data.Common;

using NSubstitute;
using NSubstitute.ExceptionExtensions;

using ServiceProvider.Application.Auth;
using ServiceProvider.Application.Auth.GetMe;
using ServiceProvider.Application.Providers.GetProvider;

namespace ServiceProvider.Application.Tests.Auth.GetMe;

public sealed class GetMeQueryHandlerTests
{
    private const string Email = "provider@example.com";
    private const string TimeZoneId = "America/Los_Angeles";

    private static readonly Guid UserId = Guid.Parse("0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4d");
    private static readonly Guid ProviderId = Guid.Parse("0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4e");

    private readonly IAccountService _accountService = Substitute.For<IAccountService>();
    private readonly IProviderReader _providerReader = Substitute.For<IProviderReader>();
    private readonly GetMeQueryHandler _handler;

    public GetMeQueryHandlerTests()
    {
        _providerReader.FindTimeZoneAsync(ProviderId, Arg.Any<CancellationToken>()).Returns(TimeZoneId);
        _handler = new GetMeQueryHandler(_accountService, _providerReader);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task HandleAsync_ExistingUser_ReturnsTheEmailWhetherItIsVerifiedTheProviderIdAndItsTimeZone(bool confirmed)
    {
        _accountService.FindEmailAsync(UserId, Arg.Any<CancellationToken>()).Returns(new AccountEmail(Email, confirmed));

        var result = await _handler.HandleAsync(new GetMeQuery(UserId, ProviderId), CancellationToken.None);

        Assert.Equal(new GetMeResult(Email, confirmed, ProviderId, TimeZoneId), result);
    }

    [Fact]
    public async Task HandleAsync_DeletedUser_ReturnsNullAndDoesNotReadTheProvider()
    {
        _accountService.FindEmailAsync(UserId, Arg.Any<CancellationToken>()).Returns((AccountEmail?)null);

        var result = await _handler.HandleAsync(new GetMeQuery(UserId, ProviderId), CancellationToken.None);

        Assert.Null(result);
        await _providerReader.DidNotReceiveWithAnyArgs().FindTimeZoneAsync(default, default);
    }

    [Fact]
    public async Task HandleAsync_MissingProvider_ReturnsTheUserWithNoTimeZone()
    {
        _accountService.FindEmailAsync(UserId, Arg.Any<CancellationToken>()).Returns(new AccountEmail(Email, true));
        _providerReader.FindTimeZoneAsync(ProviderId, Arg.Any<CancellationToken>()).Returns((string?)null);

        var result = await _handler.HandleAsync(new GetMeQuery(UserId, ProviderId), CancellationToken.None);

        Assert.Equal(new GetMeResult(Email, true, ProviderId, null), result);
    }

    [Fact]
    public async Task HandleAsync_TimeZoneReadFails_ReturnsTheUserWithNoTimeZone()
    {
        _accountService.FindEmailAsync(UserId, Arg.Any<CancellationToken>()).Returns(new AccountEmail(Email, true));
        _providerReader.FindTimeZoneAsync(ProviderId, Arg.Any<CancellationToken>()).ThrowsAsync(new TestDbException());

        var result = await _handler.HandleAsync(new GetMeQuery(UserId, ProviderId), CancellationToken.None);

        Assert.Equal(new GetMeResult(Email, true, ProviderId, null), result);
    }

    [Fact]
    public async Task HandleAsync_Canceled_Throws()
    {
        _accountService.FindEmailAsync(UserId, Arg.Any<CancellationToken>()).Returns(new AccountEmail(Email, true));
        _providerReader.FindTimeZoneAsync(ProviderId, Arg.Any<CancellationToken>()).ThrowsAsync(new OperationCanceledException());

        await Assert.ThrowsAsync<OperationCanceledException>(
            () => _handler.HandleAsync(new GetMeQuery(UserId, ProviderId), CancellationToken.None));
    }

    [Fact]
    public void Result_ToString_DoesNotContainTheEmail()
    {
        Assert.DoesNotContain(Email, new GetMeResult(Email, EmailVerified: false, ProviderId, TimeZoneId).ToString(), StringComparison.Ordinal);
    }

    /// <summary>A database error, as the SQL Server client throws one.</summary>
    private sealed class TestDbException : DbException;
}