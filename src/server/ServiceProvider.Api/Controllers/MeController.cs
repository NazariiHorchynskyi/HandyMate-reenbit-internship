using Microsoft.AspNetCore.Mvc;

using ServiceProvider.Api.Auth;
using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Auth.GetMe;
using ServiceProvider.Application.Providers;

namespace ServiceProvider.Api.Controllers;

[ApiController]
[Route("api/me")]
public sealed class MeController(GetMeQueryHandler getMeHandler, ICurrentProvider currentProvider) : ControllerBase
{
    // The remarks stay on one line on purpose: a line break in them reaches openapi.json as CRLF on Windows
    // and as LF on Linux, so the committed file would never match the CI build.
    /// <summary>Returns the signed-in user: the email, whether it is verified (Story 1.2), the Provider id (Story 1.5) and the Provider's time zone (Story 3.3).</summary>
    /// <remarks>The user comes from the access token. Never cached (<c>Cache-Control: no-store</c>): the client reads it when the app shell starts and decides from <c>emailVerified</c> whether to show the confirm-your-email banner. <c>providerId</c> comes from the access token and is the id for the <c>/api/providers/{id}</c> endpoints. <c>timeZoneId</c> is the Provider's IANA time zone, in which the client tells today and a Visit that is over; null when the Provider row is missing or the read fails (the client then uses the browser's zone). A missing or invalid token, or a user that no longer exists, returns <c>auth.unauthorized</c>.</remarks>
    [HttpGet(Name = "GetMe")]
    [ProducesResponseType<MeResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<MeResponse>> GetAsync(CancellationToken cancellationToken)
    {
        // The answer is about one user and changes when the email is confirmed: browsers and proxies must not keep it.
        Response.Headers.CacheControl = "no-store";

        // OnTokenValidated already rejects a token without a valid provider_id; the check keeps the type non-null.
        if (!UserClaims.TryGetUserId(User, out var userId) || currentProvider.ProviderId is not { } providerId)
        {
            return ApiProblems.ToResult(ApiProblems.Unauthorized());
        }

        var me = await getMeHandler.HandleAsync(new GetMeQuery(userId, providerId), cancellationToken);

        return me is null
            ? ApiProblems.ToResult(ApiProblems.Unauthorized())
            : new MeResponse(me.Email, me.EmailVerified, me.ProviderId, me.TimeZoneId);
    }
}