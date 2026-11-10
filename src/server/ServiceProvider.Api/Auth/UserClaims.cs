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

        return Guid.TryParse(user.FindFirst(JwtRegisteredClaimNames.Sub)?.Value, out userId) && userId != Guid.Empty;
    }
}