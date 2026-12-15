using System.Security.Claims;

using Microsoft.IdentityModel.JsonWebTokens;

namespace ServiceProvider.Api.Auth;

internal static class UserClaims
{
    /// <summary>
    /// The user id from the <c>sub</c> claim of the access token. Claims keep the names they were issued with
    /// (<see cref="JwtBearerOptionsSetup"/> sets <c>MapInboundClaims = false</c>).
    /// </summary>
    public static bool TryGetUserId(ClaimsPrincipal user, out Guid userId)
    {
        ArgumentNullException.ThrowIfNull(user);

        return TryGetGuid(user, JwtRegisteredClaimNames.Sub, out userId);
    }

    /// <summary>The session id from the <c>sid</c> claim of the access token: the family of its refresh token (BUG-025).</summary>
    public static bool TryGetSessionId(ClaimsPrincipal user, out Guid sessionId)
    {
        ArgumentNullException.ThrowIfNull(user);

        return TryGetGuid(user, JwtRegisteredClaimNames.Sid, out sessionId);
    }

    private static bool TryGetGuid(ClaimsPrincipal user, string claim, out Guid value) =>
        Guid.TryParse(user.FindFirst(claim)?.Value, out value) && value != Guid.Empty;
}