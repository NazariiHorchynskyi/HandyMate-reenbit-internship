namespace ServiceProvider.Application.Auth.Sessions;

/// <inheritdoc cref="ISessionIssuer"/>
public sealed class SessionIssuer(ITokenService tokenService, IRefreshTokenStore refreshTokenStore, TimeProvider timeProvider)
    : ISessionIssuer
{
    public async Task<AuthSession> IssueAsync(
        Guid userId,
        Guid providerId,
        Guid? familyId,
        CancellationToken cancellationToken)
    {
        var utcNow = timeProvider.GetUtcNow();

        // Both tokens carry the same family, so revoking it can stop the access token too (BUG-025).
        var sessionId = familyId ?? Guid.CreateVersion7(utcNow);

        var accessToken = tokenService.IssueAccessToken(userId, providerId, sessionId);
        var refreshToken = await refreshTokenStore.CreateAsync(
            userId,
            sessionId,
            utcNow,
            utcNow + SessionPolicy.RefreshTokenLifetime,
            cancellationToken);

        return new AuthSession(accessToken.Token, accessToken.ExpiresAt, refreshToken.Token, refreshToken.ExpiresAt);
    }
}