using System.Text.Json;

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

using ServiceProvider.Api.Auth;
using ServiceProvider.Api.Configuration;
using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Auth.ChangePassword;
using ServiceProvider.Application.Auth.Refresh;
using ServiceProvider.Application.Auth.Sessions;
using ServiceProvider.Application.Auth.SignIn;
using ServiceProvider.Application.Auth.SignOut;
using ServiceProvider.Application.Auth.SignUp;
using ServiceProvider.Application.Providers;

namespace ServiceProvider.Api.Controllers;

[ApiController]
[Route("api/auth")]
public sealed class AuthController(
    SignUpCommandHandler signUpHandler,
    SignInCommandHandler signInHandler,
    RefreshSessionCommandHandler refreshHandler,
    SignOutCommandHandler signOutHandler,
    ChangePasswordCommandHandler changePasswordHandler,
    ICurrentProvider currentProvider) : ControllerBase
{
    // The remarks stay on one line on purpose: a line break in them reaches openapi.json as \r\n on Windows
    // and \n on Linux, so the committed file would never match the CI build.
    /// <summary>Creates an account with its Provider and signs the new user in (Story 1.2).</summary>
    /// <remarks>Invalid fields return <c>validation.failed</c> with a code per field. An email that is already registered returns the generic <c>auth.sign_up_failed</c> without a field or a token: the response never says that the email exists (D6).</remarks>
    [HttpPost("sign-up", Name = "SignUp")]
    [AllowAnonymous]
    [EnableRateLimiting(SignUpRateLimitSettings.PolicyName)]
    [ProducesResponseType<AuthSessionResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status429TooManyRequests, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<AuthSessionResponse>> SignUpAsync(SignUpRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        var command = new SignUpCommand(request.Email ?? string.Empty, request.Password ?? string.Empty, request.TimeZoneId);
        var result = await signUpHandler.HandleAsync(command, cancellationToken);

        if (result.Response is { } signedIn)
        {
            return SessionResult(StatusCodes.Status201Created, signedIn);
        }

        return ApiProblems.ToResult(ToProblem(result.Errors));
    }

    /// <summary>Signs a Provider in with email and password (Story 1.3).</summary>
    /// <remarks>An email with no account returns <c>400 auth.account_not_found</c>, so the client can offer to create one. A wrong password, and empty or too long input, return <c>401 auth.invalid_credentials</c>.</remarks>
    [HttpPost("sign-in", Name = "SignIn")]
    [AllowAnonymous]
    [EnableRateLimiting(SignInRateLimitSettings.PolicyName)]
    [ProducesResponseType<AuthSessionResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status429TooManyRequests, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<AuthSessionResponse>> SignInAsync(SignInRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        var command = new SignInCommand(request.Email ?? string.Empty, request.Password ?? string.Empty);
        return ToActionResult(await signInHandler.HandleAsync(command, cancellationToken));
    }

    /// <summary>Exchanges a refresh token for a new access token and refresh token (Story 1.3).</summary>
    /// <remarks>The refresh token works once. An unknown, expired, revoked or already used token returns <c>auth.refresh_token_invalid</c>, and the client opens P-01. Not rate limited: the token cannot be guessed.</remarks>
    [HttpPost("refresh", Name = "RefreshSession")]
    [AllowAnonymous]
    [ProducesResponseType<AuthSessionResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<AuthSessionResponse>> RefreshAsync(RefreshRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        return ToActionResult(await refreshHandler.HandleAsync(new RefreshSessionCommand(request.RefreshToken), cancellationToken));
    }

    /// <summary>Ends the session on this device: the refresh token, every token rotated from it and the access tokens of the session stop working at once (Story 1.3).</summary>
    /// <remarks>Needs no access token, so a user whose access token has just expired can still sign out. Always returns <c>204</c>, for a valid, unknown, expired, used or revoked token alike: the answer reveals nothing, and signing out twice is fine. Other devices stay signed in. Not rate limited: the token cannot be guessed.</remarks>
    [HttpPost("sign-out", Name = "SignOut")]
    [AllowAnonymous]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<IActionResult> SignOutAsync(SignOutRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        await signOutHandler.HandleAsync(new SignOutCommand(request.RefreshToken), cancellationToken);
        return NoContent();
    }

    /// <summary>Changes the password of the signed-in user and gives this device a new session (Story 1.9).</summary>
    /// <remarks>Unlike the other actions here it needs an access token: the user and the Provider come from the token, the body carries no id; without a valid token, or for a user that no longer exists, it returns <c>401 auth.unauthorized</c>. On success returns a new session (<c>Cache-Control: no-store</c>): every older session of the user is revoked with its access token, so other devices are signed out at once, at their next request; every open reset and confirmation link stops working; the "Your password was changed" email is sent to the account's address. Every field error at once as <c>validation.failed</c>: <c>auth.current_password_wrong</c> on <c>currentPassword</c> (empty or wrong; never <c>401</c>), <c>auth.password_too_weak</c> or <c>auth.password_unchanged</c> (equal to the current one) on <c>newPassword</c>. Limit: <c>RateLimiting:ChangePassword</c>.</remarks>
    [HttpPost("change-password", Name = "ChangePassword")]
    [EnableRateLimiting(ChangePasswordRateLimitSettings.PolicyName)]
    [ProducesResponseType<AuthSessionResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status429TooManyRequests, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<AuthSessionResponse>> ChangePasswordAsync(ChangePasswordRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        // OnTokenValidated already rejects a token without a valid provider_id; the check keeps the types non-null.
        if (!UserClaims.TryGetUserId(User, out var userId) || currentProvider.ProviderId is not { } providerId)
        {
            return ApiProblems.ToResult(ApiProblems.Unauthorized());
        }

        var command = new ChangePasswordCommand(
            userId,
            providerId,
            request.CurrentPassword ?? string.Empty,
            request.NewPassword ?? string.Empty);
        var outcome = await changePasswordHandler.HandleAsync(command, cancellationToken);

        if (outcome.Session is { } session)
        {
            return SessionResult(StatusCodes.Status200OK, session);
        }

        if (outcome.UserNotFound)
        {
            return ApiProblems.ToResult(ApiProblems.Unauthorized());
        }

        var fieldErrors = outcome.Errors
            // Command property names (NewPassword) become the JSON names the client sent (newPassword).
            .Select(error => new ApiFieldError(JsonNamingPolicy.CamelCase.ConvertName(error.Field), error.Code))
            .ToArray();
        return ApiProblems.ToResult(ApiProblems.ValidationFailed(fieldErrors));
    }

    private ActionResult<AuthSessionResponse> ToActionResult(AuthSessionResult result) =>
        result.Session is { } session
            ? SessionResult(StatusCodes.Status200OK, session)
            : ApiProblems.ToResult(result.ErrorCode == ErrorCodes.AccountNotFound
                // 400, the same status as on forgot-password, so one code has one status (Design Note 1.4-T5).
                ? ApiProblems.BadRequest(result.ErrorCode)
                : ApiProblems.Unauthorized(result.ErrorCode!));

    private ObjectResult SessionResult(int statusCode, AuthSession session)
    {
        // A response with tokens must not be stored by browsers or proxies.
        Response.Headers.CacheControl = "no-store";
        return StatusCode(statusCode, AuthSessionResponse.From(session));
    }

    private static ApiProblemDetails ToProblem(IReadOnlyList<SignUpError> errors)
    {
        var fieldErrors = errors
            .Where(error => error.Field is not null)
            // Command property names (Email) become the JSON names the client sent (email).
            .Select(error => new ApiFieldError(JsonNamingPolicy.CamelCase.ConvertName(error.Field!), error.Code))
            .ToArray();

        if (fieldErrors.Length > 0)
        {
            return ApiProblems.ValidationFailed(fieldErrors);
        }

        // Errors without a field (auth.sign_up_failed) are returned as the top-level code, with no details.
        return ApiProblems.BadRequest(errors.Single().Code);
    }
}