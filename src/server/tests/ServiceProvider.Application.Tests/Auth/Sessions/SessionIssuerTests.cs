using NSubstitute;

using ServiceProvider.Application.Auth;
using ServiceProvider.Application.Auth.Sessions;

namespace ServiceProvider.Application.Tests.Auth.Sessions;

public sealed class SessionIssuerTests
{
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 4, 12, 0, 0, TimeSpan.Zero);
    private static readonly Guid UserId = Guid.NewGuid();
    private static readonly Guid ProviderId = Guid.NewGuid();
    private static readonly AccessToken AccessToken = new("signed.jwt.token", UtcNow.AddHours(1));

    private readonly ITokenService _tokenService = Substitute.For<ITokenService>();
    private readonly IRefreshTokenStore _store = Substitute.For<IRefreshTokenStore>();
    private readonly SessionIssuer _issuer;

    public SessionIssuerTests()
    {
        _tokenService.IssueAccessToken(UserId, ProviderId, Arg.Any<Guid>()).Returns(AccessToken);
        _store
            .CreateAsync(Arg.Any<Guid>(), Arg.Any<Guid>(), Arg.Any<DateTimeOffset>(), Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>())
            .Returns(call => new IssuedRefreshToken("refresh-token", call.ArgAt<DateTimeOffset>(3)));

        _issuer = new SessionIssuer(_tokenService, _store, new FixedTimeProvider(UtcNow));
    }

    [Fact]
    public async Task Issues_an_access_token_and_a_refresh_token_valid_7_days()
    {
        var session = await _issuer.IssueAsync(UserId, ProviderId, familyId: null, CancellationToken.None);

        Assert.Equal(new AuthSession(AccessToken.Token, AccessToken.ExpiresAt, "refresh-token", UtcNow.AddDays(7)), session);
        await _store.Received(1).CreateAsync(
            UserId, Arg.Any<Guid>(), UtcNow, UtcNow.AddDays(7), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task New_sign_in_starts_a_new_family_each_time()
    {
        await _issuer.IssueAsync(UserId, ProviderId, familyId: null, CancellationToken.None);
        await _issuer.IssueAsync(UserId, ProviderId, familyId: null, CancellationToken.None);

        var families = _store.ReceivedCalls().Select(call => (Guid)call.GetArguments()[1]!).ToArray();
        Assert.Equal(2, families.Length);
        Assert.All(families, family => Assert.NotEqual(Guid.Empty, family));
        Assert.NotEqual(families[0], families[1]);
    }

    [Fact]
    public async Task Refresh_keeps_the_family()
    {
        var familyId = Guid.NewGuid();

        await _issuer.IssueAsync(UserId, ProviderId, familyId, CancellationToken.None);

        await _store.Received(1).CreateAsync(UserId, familyId, UtcNow, UtcNow.AddDays(7), Arg.Any<CancellationToken>());
        _tokenService.Received(1).IssueAccessToken(UserId, ProviderId, familyId);
    }

    [Fact]
    public async Task New_sign_in_gives_both_tokens_the_same_family()
    {
        await _issuer.IssueAsync(UserId, ProviderId, familyId: null, CancellationToken.None);

        var family = (Guid)Assert.Single(_store.ReceivedCalls()).GetArguments()[1]!;
        _tokenService.Received(1).IssueAccessToken(UserId, ProviderId, family);
    }

    [Fact]
    public void Session_ToString_does_not_contain_the_tokens()
    {
        var session = new AuthSession("access-secret", UtcNow, "refresh-secret", UtcNow);

        Assert.DoesNotContain("access-secret", session.ToString(), StringComparison.Ordinal);
        Assert.DoesNotContain("refresh-secret", session.ToString(), StringComparison.Ordinal);
    }
}