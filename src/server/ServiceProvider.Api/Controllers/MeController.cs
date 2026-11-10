using Microsoft.AspNetCore.Mvc;

using ServiceProvider.Api.Auth;
using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Auth.GetMe;

namespace ServiceProvider.Api.Controllers;

[ApiController]
[Route("api/me")]
public sealed class MeController(GetMeQueryHandler getMeHandler) : ControllerBase
{
    // The remarks stay on one line on purpose: a line break in them reaches openapi.json as CRLF on Windows
    // and as LF on Linux, so the committed file would never match the CI build.
    /// <summary>Returns the signed-in user: the email and whether it is verified (Story 1.2).</summary>
    /// <remarks>The user comes from the access token. Never cached (<c>Cache-Control: no-store</c>): the client reads it when the app shell starts and decides from <c>emailVerified</c> whether to show the confirm-your-email banner. A missing or invalid token, or a user that no longer exists, returns <c>auth.unauthorized</c>.</remarks>
    [HttpGet(Name = "GetMe")]
    [ProducesResponseType<MeResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<MeResponse>> GetAsync(CancellationToken cancellationToken)
    {
        // The answer is about one user and changes when the email is confirmed: browsers and proxies must not keep it.
        Response.Headers.CacheControl = "no-store";

        if (!UserClaims.TryGetUserId(User, out var userId))
        {
            return ApiProblems.ToResult(ApiProblems.Unauthorized());
        }

        var me = await getMeHandler.HandleAsync(new GetMeQuery(userId), cancellationToken);

        return me is null
            ? ApiProblems.ToResult(ApiProblems.Unauthorized())
            : new MeResponse(me.Email, me.EmailVerified);
    }
}