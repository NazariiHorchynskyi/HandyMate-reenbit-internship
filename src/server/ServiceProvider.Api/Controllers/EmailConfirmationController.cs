using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

using ServiceProvider.Api.Auth;
using ServiceProvider.Api.Configuration;
using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Auth.ConfirmEmail;
using ServiceProvider.Application.Auth.ResendConfirmation;

namespace ServiceProvider.Api.Controllers;

/// <summary>Confirming the email address of an account (Story 1.2). Same <c>api/auth</c> routes as the other account endpoints.</summary>
[ApiController]
[Route("api/auth")]
public sealed class EmailConfirmationController(
    ConfirmEmailCommandHandler confirmEmailHandler,
    ResendConfirmationCommandHandler resendConfirmationHandler) : ControllerBase
{
    // The remarks stay on one line on purpose: a line break in them reaches openapi.json as CRLF on Windows
    // and as LF on Linux, so the committed file would never match the CI build.
    /// <summary>Confirms the email of the user from the link sent by email (Story 1.2).</summary>
    /// <remarks><c>204</c> when the email is confirmed, also when it already was. Anything else (wrong, changed or expired link, unknown user) returns <c>auth.confirmation_link_invalid</c>; the client then offers to send a new link. Called by the client page the link opens, never by a link in the email itself, so mail scanners that open links cannot confirm it.</remarks>
    [HttpPost("confirm-email", Name = "ConfirmEmail")]
    // Called by the page an email link opens, often by someone who is not signed in.
    [AllowAnonymous]
    [EnableRateLimiting(ConfirmEmailRateLimitSettings.PolicyName)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status429TooManyRequests, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<IActionResult> ConfirmEmailAsync(ConfirmEmailRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        var command = new ConfirmEmailCommand(request.UserId ?? string.Empty, request.Token ?? string.Empty);
        var result = await confirmEmailHandler.HandleAsync(command, cancellationToken);

        return result.Succeeded
            ? NoContent()
            : ApiProblems.ToResult(ApiProblems.BadRequest(result.ErrorCode!));
    }

    /// <summary>Sends a new confirmation link to the signed-in user if the email is not confirmed yet (Story 1.2).</summary>
    /// <remarks>Needs an access token and no body: the email is the one of the user in the token. Always <c>202</c> for a signed-in user, whether or not an email was sent (a confirmed email, or a request inside the one-email-per-minute limit, sends nothing), so the client must not promise that an email was sent.</remarks>
    [HttpPost("resend-confirmation", Name = "ResendConfirmation")]
    [EnableRateLimiting(ResendConfirmationRateLimitSettings.PolicyName)]
    [ProducesResponseType(StatusCodes.Status202Accepted)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status429TooManyRequests, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<IActionResult> ResendConfirmationAsync(CancellationToken cancellationToken)
    {
        if (!UserClaims.TryGetUserId(User, out var userId))
        {
            return ApiProblems.ToResult(ApiProblems.Unauthorized());
        }

        await resendConfirmationHandler.HandleAsync(new ResendConfirmationCommand(userId), cancellationToken);

        return Accepted();
    }

    /// <summary>Sends a new confirmation link to the user from a confirmation link that does not work, without a sign-in (Story 1.2).</summary>
    /// <remarks>Anonymous: the page that link opens is often used on another device. Takes only the <c>userId</c> from the link and sends to the address stored on that account, never to an address from the request. Always <c>202</c>, whether or not an email was sent (a missing, malformed or unknown user, a confirmed email, or a request inside the one-email-per-minute limit, sends nothing), so the client must not promise that an email was sent. An empty or unreadable body is the only <c>400</c>: it is rejected before this runs.</remarks>
    [HttpPost("resend-confirmation-by-link", Name = "ResendConfirmationByLink")]
    // Called by the page an email link opens, often by someone who is not signed in.
    [AllowAnonymous]
    [EnableRateLimiting(ResendConfirmationRateLimitSettings.PolicyName)]
    [ProducesResponseType(StatusCodes.Status202Accepted)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status429TooManyRequests, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<IActionResult> ResendConfirmationByLinkAsync(ResendConfirmationByLinkRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        // A value that is not a user id sends nothing and gets the same answer as a real one (D6).
        if (Guid.TryParse(request.UserId, out var userId))
        {
            await resendConfirmationHandler.HandleAsync(new ResendConfirmationCommand(userId), cancellationToken);
        }

        return Accepted();
    }
}