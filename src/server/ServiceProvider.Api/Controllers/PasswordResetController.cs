using System.Text.Json;

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

using ServiceProvider.Api.Configuration;
using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Auth.PasswordReset;

namespace ServiceProvider.Api.Controllers;

/// <summary>Resetting a forgotten password (Story 1.4). Same <c>api/auth</c> routes as the other account endpoints; all anonymous.</summary>
[ApiController]
[Route("api/auth")]
public sealed class PasswordResetController(
    RequestPasswordResetCommandHandler requestHandler,
    CheckResetLinkCommandHandler checkHandler,
    ResetPasswordCommandHandler resetHandler) : ControllerBase
{
    // The remarks stay on one line on purpose: a line break in them reaches openapi.json as CRLF on Windows
    // and as LF on Linux, so the committed file would never match the CI build.
    /// <summary>Sends a password reset link to the email if it has an account (Story 1.4).</summary>
    /// <remarks><c>202</c> with no body when the email has an account, also when an email was already sent to the address in the last minute (then no second one is sent). An email with no account, or an empty or invalid one, returns <c>400 auth.account_not_found</c> and nothing is sent; the client offers to create an account. A missing or unreadable body is <c>400 validation.failed</c>. The link works for 60 minutes.</remarks>
    [HttpPost("forgot-password", Name = "ForgotPassword")]
    [AllowAnonymous]
    [EnableRateLimiting(ForgotPasswordRateLimitSettings.PolicyName)]
    [ProducesResponseType(StatusCodes.Status202Accepted)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status429TooManyRequests, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<IActionResult> ForgotPasswordAsync(ForgotPasswordRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        var result = await requestHandler.HandleAsync(new RequestPasswordResetCommand(request.Email ?? string.Empty), cancellationToken);

        return result == RequestPasswordResetResult.Accepted
            ? Accepted()
            : ApiProblems.ToResult(ApiProblems.BadRequest(ErrorCodes.AccountNotFound));
    }

    /// <summary>Checks that a password reset link still works, so the page can say at once that it expired (Story 1.4).</summary>
    /// <remarks><c>204</c> when the link can still set a new password. A wrong, changed, expired or already used link, or an unknown user, returns <c>auth.reset_link_invalid</c>; the client then offers to request a new link. Changes nothing. Called by the client page the link opens, never by a link in the email itself.</remarks>
    [HttpPost("reset-password/check", Name = "CheckResetLink")]
    [AllowAnonymous]
    [EnableRateLimiting(ResetPasswordRateLimitSettings.PolicyName)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status429TooManyRequests, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<IActionResult> CheckResetLinkAsync(ResetLinkRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        var command = new CheckResetLinkCommand(request.UserId ?? string.Empty, request.Token ?? string.Empty);
        var valid = await checkHandler.HandleAsync(command, cancellationToken);

        return valid
            ? NoContent()
            : ApiProblems.ToResult(ApiProblems.BadRequest(ErrorCodes.ResetLinkInvalid));
    }

    /// <summary>Sets a new password from a reset link and signs the user in (Story 1.4).</summary>
    /// <remarks>On success returns a new session, the link and every other open reset link stop working, every older session is revoked with its access token, so other devices are signed out at once, at their next request, and the email counts as confirmed. A password that breaks D2 returns <c>validation.failed</c> with <c>auth.password_too_weak</c> on <c>newPassword</c>. A wrong, changed, expired or already used link returns <c>auth.reset_link_invalid</c>.</remarks>
    [HttpPost("reset-password", Name = "ResetPassword")]
    [AllowAnonymous]
    [EnableRateLimiting(ResetPasswordRateLimitSettings.PolicyName)]
    [ProducesResponseType<AuthSessionResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status429TooManyRequests, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<AuthSessionResponse>> ResetPasswordAsync(ResetPasswordRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        var command = new ResetPasswordCommand(
            request.UserId ?? string.Empty,
            request.Token ?? string.Empty,
            request.NewPassword ?? string.Empty);
        var outcome = await resetHandler.HandleAsync(command, cancellationToken);

        if (outcome.Session is { } session)
        {
            // A response with tokens must not be stored by browsers or proxies.
            Response.Headers.CacheControl = "no-store";
            return Ok(AuthSessionResponse.From(session));
        }

        var problem = outcome.Field is { } field
            // Command property names (NewPassword) become the JSON names the client sent (newPassword).
            ? ApiProblems.ValidationFailed([new ApiFieldError(JsonNamingPolicy.CamelCase.ConvertName(field), outcome.ErrorCode!)])
            : ApiProblems.BadRequest(outcome.ErrorCode!);

        return ApiProblems.ToResult(problem);
    }
}