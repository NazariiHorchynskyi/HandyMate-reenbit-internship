using NSubstitute;

using ServiceProvider.Application.Auth.Sessions;

namespace ServiceProvider.Application.Tests.Auth.Sessions;

public sealed class RefreshTokenRedeemerTests
{
    private const string Token = "client-refresh-token";

    private static readonly DateTimeOffset UtcNow = new(2026, 11, 4, 12, 0, 0, TimeSpan.Zero);
    private static readonly Guid TokenId = Guid.NewGuid();
    private static readonly Guid UserId = Guid.NewGuid();
    private static readonly Guid FamilyId = Guid.NewGuid();

    private readonly IRefreshTokenStore _store = Substitute.For<IRefreshTokenStore>();
    private readonly RefreshTokenRedeemer _redeemer;

    public RefreshTokenRedeemerTests()
    {
        _store.TryMarkUsedAsync(Arg.Any<Guid>(), Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>()).Returns(true);
        _redeemer = new RefreshTokenRedeemer(_store, new FixedTimeProvider(UtcNow));
    }

    [Fact]
    public async Task Unused_valid_token_is_marked_used_and_returns_its_user_and_family()
    {
        Stored(Valid());

        var result = await RedeemAsync();

        Assert.True(result.Succeeded);
        Assert.Equal(UserId, result.UserId);
        Assert.Equal(FamilyId, result.FamilyId);
        await _store.Received(1).TryMarkUsedAsync(TokenId, UtcNow, Arg.Any<CancellationToken>());
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public async Task Empty_token_is_invalid_without_a_database_call(string? token)
    {
        var result = await _redeemer.RedeemAsync(token, CancellationToken.None);

        Assert.Equal(RefreshTokenRedemptionOutcome.Invalid, result.Outcome);
        await _store.DidNotReceiveWithAnyArgs().FindAsync(default!, default);
    }

    [Fact]
    public async Task Too_long_token_is_invalid_without_a_database_call()
    {
        var result = await _redeemer.RedeemAsync(new string('a', SessionPolicy.RefreshTokenMaxLength + 1), CancellationToken.None);

        Assert.Equal(RefreshTokenRedemptionOutcome.Invalid, result.Outcome);
        await _store.DidNotReceiveWithAnyArgs().FindAsync(default!, default);
    }

    [Fact]
    public async Task Unknown_token_is_invalid()
    {
        var result = await RedeemAsync();

        Assert.Equal(RefreshTokenRedemptionOutcome.Invalid, result.Outcome);
        await AssertNothingChangedAsync();
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public async Task Expired_token_is_invalid(int secondsUntilExpiry)
    {
        Stored(Valid() with { ExpiresAt = UtcNow.AddSeconds(secondsUntilExpiry) });

        var result = await RedeemAsync();

        Assert.Equal(RefreshTokenRedemptionOutcome.Invalid, result.Outcome);
        await AssertNothingChangedAsync();
    }

    [Fact]
    public async Task Revoked_token_is_invalid()
    {
        Stored(Valid() with { RevokedAt = UtcNow.AddMinutes(-5) });

        var result = await RedeemAsync();

        Assert.Equal(RefreshTokenRedemptionOutcome.Invalid, result.Outcome);
        await AssertNothingChangedAsync();
    }

    [Theory]
    [InlineData(0)]
    [InlineData(30)]
    public async Task Token_used_again_within_the_grace_period_is_invalid_and_the_family_is_kept(int secondsSinceUse)
    {
        Stored(Valid() with { UsedAt = UtcNow.AddSeconds(-secondsSinceUse) });

        var result = await RedeemAsync();

        Assert.Equal(RefreshTokenRedemptionOutcome.Invalid, result.Outcome);
        await AssertNothingChangedAsync();
    }

    [Fact]
    public async Task Token_used_again_after_the_grace_period_revokes_its_family()
    {
        Stored(Valid() with { UsedAt = UtcNow.AddSeconds(-31) });

        var result = await RedeemAsync();

        Assert.Equal(RefreshTokenRedemptionOutcome.ReuseDetected, result.Outcome);
        Assert.False(result.Succeeded);
        await _store.Received(1).RevokeFamilyAsync(FamilyId, UtcNow, RefreshTokenRevocationReason.ReuseDetected, Arg.Any<CancellationToken>());
        await _store.DidNotReceiveWithAnyArgs().TryMarkUsedAsync(default, default, default);
    }

    [Fact]
    public async Task Losing_the_race_to_a_parallel_request_is_invalid_and_the_family_is_kept()
    {
        Stored(Valid());
        _store.TryMarkUsedAsync(TokenId, UtcNow, Arg.Any<CancellationToken>()).Returns(false);

        var result = await RedeemAsync();

        Assert.Equal(RefreshTokenRedemptionOutcome.Invalid, result.Outcome);
        await _store.DidNotReceiveWithAnyArgs().RevokeFamilyAsync(default, default, default, default);
    }

    private static StoredRefreshToken Valid() =>
        new(TokenId, UserId, FamilyId, UtcNow.AddDays(7), UsedAt: null, RevokedAt: null);

    private void Stored(StoredRefreshToken token) =>
        _store.FindAsync(Token, Arg.Any<CancellationToken>()).Returns(token);

    private Task<RefreshTokenRedemption> RedeemAsync() => _redeemer.RedeemAsync(Token, CancellationToken.None);

    private async Task AssertNothingChangedAsync()
    {
        await _store.DidNotReceiveWithAnyArgs().TryMarkUsedAsync(default, default, default);
        await _store.DidNotReceiveWithAnyArgs().RevokeFamilyAsync(default, default, default, default);
    }
}