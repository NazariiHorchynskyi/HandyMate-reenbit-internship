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

        var accessToken = tokenService.IssueAccessToken(userId, providerId);
        var refreshToken = await refreshTokenStore.CreateAsync(
            userId,
            familyId ?? Guid.CreateVersion7(utcNow),
            utcNow,
            utcNow + SessionPolicy.RefreshTokenLifetime,
            cancellationToken);

        return new AuthSession(accessToken.Token, accessToken.ExpiresAt, refreshToken.Token, refreshToken.ExpiresAt);
    }
}