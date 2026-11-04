using System.Text.Json;

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

using ServiceProvider.Api.Configuration;
using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Auth.SignUp;

namespace ServiceProvider.Api.Controllers;

[ApiController]
[Route("api/auth")]
public sealed class AuthController(SignUpCommandHandler signUpHandler) : ControllerBase
{
    // The remarks stay on one line on purpose: a line break in them reaches openapi.json as \r\n on Windows
    // and \n on Linux, so the committed file would never match the CI build.
    /// <summary>Creates an account with its Provider and signs the new user in (Story 1.2).</summary>
    /// <remarks>Invalid fields return <c>validation.failed</c> with a code per field. An email that is already registered returns the generic <c>auth.sign_up_failed</c> without a field or a token: the response never says that the email exists (D6).</remarks>
    [HttpPost("sign-up", Name = "SignUp")]
    [AllowAnonymous]
    [EnableRateLimiting(SignUpRateLimitSettings.PolicyName)]
    [ProducesResponseType<AccessTokenResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status429TooManyRequests, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<AccessTokenResponse>> SignUpAsync(SignUpRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        var command = new SignUpCommand(request.Email ?? string.Empty, request.Password ?? string.Empty, request.TimeZoneId);
        var result = await signUpHandler.HandleAsync(command, cancellationToken);

        if (result.Response is { } signedIn)
        {
            // A response with a token must not be stored by browsers or proxies.
            Response.Headers.CacheControl = "no-store";
            return StatusCode(
                StatusCodes.Status201Created,
                new AccessTokenResponse(signedIn.AccessToken, signedIn.AccessTokenExpiresAt));
        }

        return ApiProblems.ToResult(ToProblem(result.Errors));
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