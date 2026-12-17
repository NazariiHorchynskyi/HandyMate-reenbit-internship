namespace ServiceProvider.Application.Auth.Sessions;

/// <summary>
/// The one place that signs a user in: issues an access token and a refresh token together.
/// Sign-up, sign-in and refresh all call it (Design Note 1.3-T2, decision 6).
/// </summary>
public interface ISessionIssuer
{
    /// <param name="userId">The Identity user; the access token's <c>sub</c>.</param>
    /// <param name="providerId">The user's Provider; the access token's <c>provider_id</c>.</param>
    /// <param name="familyId">
    /// Null for a new sign-in (starts a new family). The family of the redeemed token for a refresh, so reuse of
    /// any older token of this sign-in revokes the new tokens too. Also the access token's <c>sid</c>.
    /// </param>
    /// <param name="cancellationToken">Cancels saving the refresh token.</param>
    Task<AuthSession> IssueAsync(Guid userId, Guid providerId, Guid? familyId, CancellationToken cancellationToken);
}

/// <summary>A signed-in session: what sign-up, sign-in and refresh return.</summary>
/// <param name="AccessToken">The JWT for <c>Authorization: Bearer</c>, valid 1 hour (D4).</param>
/// <param name="AccessTokenExpiresAt">When the access token expires (UTC).</param>
/// <param name="RefreshToken">Exchanged once for a new pair at <c>POST /api/auth/refresh</c>.</param>
/// <param name="RefreshTokenExpiresAt">When the refresh token expires (UTC), 7 days after it was issued (D4).</param>
public sealed record AuthSession(
    string AccessToken,
    DateTimeOffset AccessTokenExpiresAt,
    string RefreshToken,
    DateTimeOffset RefreshTokenExpiresAt)
{
    // Tokens must never end up in logs through the record's generated ToString.
    public override string ToString() =>
        $"{nameof(AuthSession)} {{ AccessTokenExpiresAt = {AccessTokenExpiresAt:O}, RefreshTokenExpiresAt = {RefreshTokenExpiresAt:O} }}";
}