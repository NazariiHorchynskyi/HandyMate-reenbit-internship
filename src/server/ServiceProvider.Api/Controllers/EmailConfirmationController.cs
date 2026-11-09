using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

using ServiceProvider.Api.Configuration;
using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Auth.ConfirmEmail;
using ServiceProvider.Application.Auth.ResendConfirmation;

namespace ServiceProvider.Api.Controllers;

/// <summary>Confirming the email address of an account (Story 1.2). Same <c>api/auth</c> routes as the other account endpoints.</summary>
[ApiController]
[Route("api/auth")]
// Both endpoints are called by pages that open from an email link, often by someone who is not signed in.
[AllowAnonymous]
public sealed class EmailConfirmationController(
    ConfirmEmailCommandHandler confirmEmailHandler,
    ResendConfirmationCommandHandler resendConfirmationHandler) : ControllerBase
{
    // The remarks stay on one line on purpose: a line break in them reaches openapi.json as CRLF on Windows
    // and as LF on Linux, so the committed file would never match the CI build.
    /// <summary>Confirms the email of the user from the link sent by email (Story 1.2).</summary>
    /// <remarks><c>204</c> when the email is confirmed, also when it already was. Anything else (wrong, changed or expired link, unknown user) returns <c>auth.confirmation_link_invalid</c>; the client then offers to send a new link. Called by the client page the link opens, never by a link in the email itself, so mail scanners that open links cannot confirm it.</remarks>
    [HttpPost("confirm-email", Name = "ConfirmEmail")]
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

    /// <summary>Sends a new confirmation link if the account exists and is not confirmed yet (Story 1.2).</summary>
    /// <remarks>Always <c>202</c>, whether or not the email is registered or an email was sent, so the response never says that an email exists (D6). At most one email per address per minute is sent; a request inside that minute also returns <c>202</c>, so the client must not promise that an email was sent.</remarks>
    [HttpPost("resend-confirmation", Name = "ResendConfirmation")]
    [EnableRateLimiting(ResendConfirmationRateLimitSettings.PolicyName)]
    [ProducesResponseType(StatusCodes.Status202Accepted)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status429TooManyRequests, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<IActionResult> ResendConfirmationAsync(ResendConfirmationRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        await resendConfirmationHandler.HandleAsync(new ResendConfirmationCommand(request.Email ?? string.Empty), cancellationToken);

        return Accepted();
    }
}