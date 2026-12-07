using System.Security.Claims;

using ServiceProvider.Application.Providers;
using ServiceProvider.Infrastructure.Auth;

namespace ServiceProvider.Api.Auth;

/// <summary>The current Provider of an HTTP request: the <c>provider_id</c> claim of its validated access token.</summary>
/// <remarks>
/// Replaces the Infrastructure default (<c>NoCurrentProvider</c>). The value comes from the request's validated access
/// token, on any endpoint that receives one; a request without a valid token gets null, and Provider-scoped reads
/// find nothing. Under <c>/api/public</c> it is always null, also with a valid token: no public route has a signed-in
/// Provider, and the Customer's link acts as its Estimate's Provider (Design Note 4.8-T1, decision 1).
/// </remarks>
internal sealed class HttpCurrentProvider(IHttpContextAccessor httpContextAccessor) : ICurrentProvider
{
    // The public routes (the Customer's link); a segment boundary, so /api/publicity is not one of them.
    private static readonly PathString PublicPath = new("/api/public");

    public Guid? ProviderId => httpContextAccessor.HttpContext is { } context && !IsPublic(context.Request.Path)
        ? ReadProviderId(context.User)
        : null;

    private static bool IsPublic(PathString path) => path.StartsWithSegments(PublicPath, StringComparison.OrdinalIgnoreCase);

    /// <summary>
    /// The Provider id of a signed-in user, or null when the claim is missing, repeated, not a GUID or empty.
    /// <c>OnTokenValidated</c> rejects a token for which this returns null (Design Note 1.3-T5, decision C).
    /// </summary>
    public static Guid? ReadProviderId(ClaimsPrincipal? user)
    {
        var claims = user?.FindAll(JwtTokenService.ProviderIdClaim).Take(2).ToArray() ?? [];
        return claims.Length == 1 && Guid.TryParse(claims[0].Value, out var providerId) && providerId != Guid.Empty
            ? providerId
            : null;
    }
}