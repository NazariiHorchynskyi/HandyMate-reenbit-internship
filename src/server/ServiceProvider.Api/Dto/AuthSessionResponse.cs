using ServiceProvider.Application.Auth.Sessions;

namespace ServiceProvider.Api.Dto;

/// <summary>The user is signed in: returned by sign-up, sign-in and refresh.</summary>
/// <param name="AccessToken">The JWT access token for the <c>Authorization: Bearer</c> header.</param>
/// <param name="AccessTokenExpiresAt">When the access token expires (UTC), 1 hour after it was issued (D4).</param>
/// <param name="RefreshToken">Sent once to <c>POST /api/auth/refresh</c> for a new pair; it then stops working.</param>
/// <param name="RefreshTokenExpiresAt">When the refresh token expires (UTC), 7 days after it was issued (D4).</param>
public sealed record AuthSessionResponse(
    string AccessToken,
    DateTimeOffset AccessTokenExpiresAt,
    string RefreshToken,
    DateTimeOffset RefreshTokenExpiresAt)
{
    // Tokens must never end up in logs through the record's generated ToString.
    public override string ToString() =>
        $"{nameof(AuthSessionResponse)} {{ AccessTokenExpiresAt = {AccessTokenExpiresAt:O}, RefreshTokenExpiresAt = {RefreshTokenExpiresAt:O} }}";

    public static AuthSessionResponse From(AuthSession session)
    {
        ArgumentNullException.ThrowIfNull(session);

        return new AuthSessionResponse(
            session.AccessToken,
            session.AccessTokenExpiresAt,
            session.RefreshToken,
            session.RefreshTokenExpiresAt);
    }
}