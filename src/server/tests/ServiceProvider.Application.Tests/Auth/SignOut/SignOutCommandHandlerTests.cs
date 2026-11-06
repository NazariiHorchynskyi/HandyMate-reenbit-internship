using NSubstitute;

using ServiceProvider.Application.Auth.Sessions;
using ServiceProvider.Application.Auth.SignOut;

namespace ServiceProvider.Application.Tests.Auth.SignOut;

public sealed class SignOutCommandHandlerTests
{
    private const string Token = "client-refresh-token";

    private static readonly DateTimeOffset UtcNow = new(2026, 11, 6, 12, 0, 0, TimeSpan.Zero);
    private static readonly Guid FamilyId = Guid.NewGuid();

    private readonly IRefreshTokenStore _store = Substitute.For<IRefreshTokenStore>();
    private readonly SignOutCommandHandler _handler;

    public SignOutCommandHandlerTests() => _handler = new SignOutCommandHandler(_store, new FixedTimeProvider(UtcNow));

    public static TheoryData<string> TokenStates => ["valid", "used", "expired", "revoked"];

    [Theory]
    [MemberData(nameof(TokenStates))]
    public async Task Found_token_in_any_state_revokes_its_family_as_a_sign_out(string state)
    {
        _store.FindAsync(Token, Arg.Any<CancellationToken>()).Returns(Stored(state));

        await _handler.HandleAsync(new SignOutCommand(Token), CancellationToken.None);

        await _store.Received(1).RevokeFamilyAsync(
            FamilyId, UtcNow, RefreshTokenRevocationReason.SignOut, Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Unknown_token_revokes_nothing()
    {
        await _handler.HandleAsync(new SignOutCommand(Token), CancellationToken.None);

        await _store.Received(1).FindAsync(Token, Arg.Any<CancellationToken>());
        await _store.DidNotReceiveWithAnyArgs().RevokeFamilyAsync(default, default, default, default);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public async Task Empty_token_does_not_call_the_store(string? token)
    {
        await _handler.HandleAsync(new SignOutCommand(token), CancellationToken.None);

        AssertStoreNotCalled();
    }

    [Fact]
    public async Task Too_long_token_does_not_call_the_store()
    {
        var token = new string('a', SessionPolicy.RefreshTokenMaxLength + 1);

        await _handler.HandleAsync(new SignOutCommand(token), CancellationToken.None);

        AssertStoreNotCalled();
    }

    [Fact]
    public void Command_ToString_does_not_contain_the_token()
    {
        Assert.DoesNotContain(Token, new SignOutCommand(Token).ToString(), StringComparison.Ordinal);
    }

    private static StoredRefreshToken Stored(string state)
    {
        var valid = new StoredRefreshToken(
            Guid.NewGuid(), Guid.NewGuid(), FamilyId, UtcNow.AddDays(7), UsedAt: null, RevokedAt: null);

        return state switch
        {
            "used" => valid with { UsedAt = UtcNow.AddMinutes(-5) },
            "expired" => valid with { ExpiresAt = UtcNow.AddDays(-1) },
            "revoked" => valid with { RevokedAt = UtcNow.AddMinutes(-5) },
            _ => valid,
        };
    }

    private void AssertStoreNotCalled() => Assert.Empty(_store.ReceivedCalls());
}