using NSubstitute;

using ServiceProvider.Application.Auth;
using ServiceProvider.Application.Auth.Refresh;
using ServiceProvider.Application.Auth.Sessions;
using ServiceProvider.Application.Persistence;

namespace ServiceProvider.Application.Tests.Auth.Refresh;

public sealed class RefreshSessionCommandHandlerTests
{
    private const string Token = "client-refresh-token";

    private static readonly DateTimeOffset UtcNow = new(2026, 11, 4, 12, 0, 0, TimeSpan.Zero);
    private static readonly Guid TokenId = Guid.NewGuid();
    private static readonly Guid UserId = Guid.NewGuid();
    private static readonly Guid ProviderId = Guid.NewGuid();
    private static readonly Guid FamilyId = Guid.NewGuid();
    private static readonly AuthSession Session = new("access", UtcNow.AddHours(1), "refresh", UtcNow.AddDays(7));

    private readonly IRefreshTokenStore _store = Substitute.For<IRefreshTokenStore>();
    private readonly IAccountService _accountService = Substitute.For<IAccountService>();
    private readonly ISessionIssuer _sessionIssuer = Substitute.For<ISessionIssuer>();
    private readonly RecordingUnitOfWork _unitOfWork = new();
    private readonly RefreshSessionCommandHandler _handler;

    public RefreshSessionCommandHandlerTests()
    {
        _store.FindAsync(Token, Arg.Any<CancellationToken>())
            .Returns(new StoredRefreshToken(TokenId, UserId, FamilyId, UtcNow.AddDays(1), UsedAt: null, RevokedAt: null));
        _store.TryMarkUsedAsync(TokenId, Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>()).Returns(true);
        _accountService.FindProviderIdAsync(UserId, Arg.Any<CancellationToken>()).Returns(ProviderId);
        _sessionIssuer
            .IssueAsync(Arg.Any<Guid>(), Arg.Any<Guid>(), Arg.Any<Guid?>(), Arg.Any<CancellationToken>())
            .Returns(Session);

        var redeemer = new RefreshTokenRedeemer(_store, new FixedTimeProvider(UtcNow));
        _handler = new RefreshSessionCommandHandler(redeemer, _accountService, _sessionIssuer, _unitOfWork);
    }

    [Fact]
    public async Task Valid_token_returns_a_new_pair_in_the_same_family_inside_one_transaction()
    {
        var result = await HandleAsync(Token);

        Assert.Same(Session, result.Session);
        await _sessionIssuer.Received(1).IssueAsync(UserId, ProviderId, FamilyId, Arg.Any<CancellationToken>());
        // Marking the old token used and saving the new one happen in the same transaction.
        Assert.Equal(1, _unitOfWork.Transactions);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    public async Task Missing_token_is_invalid_without_a_transaction(string? token)
    {
        var result = await HandleAsync(token);

        Assert.Equal(AuthErrorCodes.RefreshTokenInvalid, result.ErrorCode);
        Assert.Equal(0, _unitOfWork.Transactions);
    }

    [Fact]
    public async Task Token_the_redeemer_rejects_is_invalid_and_issues_nothing()
    {
        _store.FindAsync(Token, Arg.Any<CancellationToken>()).Returns((StoredRefreshToken?)null);

        var result = await HandleAsync(Token);

        Assert.Equal(AuthErrorCodes.RefreshTokenInvalid, result.ErrorCode);
        await _sessionIssuer.DidNotReceiveWithAnyArgs().IssueAsync(default, default, default, default);
    }

    [Fact]
    public async Task Reused_token_revokes_the_family_and_returns_the_same_code()
    {
        _store.FindAsync(Token, Arg.Any<CancellationToken>())
            .Returns(new StoredRefreshToken(TokenId, UserId, FamilyId, UtcNow.AddDays(1), UtcNow.AddMinutes(-5), null));

        var result = await HandleAsync(Token);

        Assert.Equal(AuthErrorCodes.RefreshTokenInvalid, result.ErrorCode);
        await _store.Received(1).RevokeFamilyAsync(FamilyId, UtcNow, RefreshTokenRevocationReason.ReuseDetected, Arg.Any<CancellationToken>());
        // The revoke happens inside the transaction, which is committed although the result is a failure.
        Assert.Equal(1, _unitOfWork.Transactions);
    }

    [Fact]
    public async Task User_without_a_provider_is_invalid()
    {
        _accountService.FindProviderIdAsync(UserId, Arg.Any<CancellationToken>()).Returns((Guid?)null);

        var result = await HandleAsync(Token);

        Assert.Equal(AuthErrorCodes.RefreshTokenInvalid, result.ErrorCode);
        await _sessionIssuer.DidNotReceiveWithAnyArgs().IssueAsync(default, default, default, default);
    }

    [Fact]
    public void Command_ToString_does_not_contain_the_token()
    {
        Assert.DoesNotContain(Token, new RefreshSessionCommand(Token).ToString(), StringComparison.Ordinal);
    }

    private Task<AuthSessionResult> HandleAsync(string? token) =>
        _handler.HandleAsync(new RefreshSessionCommand(token), CancellationToken.None);

    /// <summary>Runs the work directly and counts the transactions that were started.</summary>
    private sealed class RecordingUnitOfWork : IUnitOfWork
    {
        public int Transactions { get; private set; }

        public Task<T> ExecuteInTransactionAsync<T>(Func<CancellationToken, Task<T>> work, CancellationToken cancellationToken)
        {
            Transactions++;
            return work(cancellationToken);
        }
    }
}