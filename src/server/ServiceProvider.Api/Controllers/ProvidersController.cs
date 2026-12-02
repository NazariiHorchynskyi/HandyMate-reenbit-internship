using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

using ServiceProvider.Api.Configuration;
using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Providers.CompleteOnboarding;
using ServiceProvider.Application.Providers.GetProvider;
using ServiceProvider.Application.Providers.RemoveLogo;
using ServiceProvider.Application.Providers.UpdateProfile;
using ServiceProvider.Application.Providers.UpdateTaxAndTimeZone;
using ServiceProvider.Application.Providers.UploadLogo;

namespace ServiceProvider.Api.Controllers;

[ApiController]
[Route("api/providers")]
public sealed class ProvidersController(
    GetProviderQueryHandler getProviderHandler,
    CompleteOnboardingCommandHandler completeOnboardingHandler,
    UpdateProfileCommandHandler updateProfileHandler,
    UpdateTaxAndTimeZoneCommandHandler updateTaxAndTimeZoneHandler,
    UploadLogoCommandHandler uploadLogoHandler,
    RemoveLogoCommandHandler removeLogoHandler) : ControllerBase
{
    // Just above the file limit: the multipart framing and the other form fields need a little room. A request over it
    // is cut off while it is read; the file limit itself is checked on the file (LogoRules.MaxBytes).
    private const long LogoRequestSizeLimit = LogoRules.MaxBytes + (64 * 1024);

    // The remarks stay on one line on purpose: a line break in them reaches openapi.json as \r\n on Windows
    // and \n on Linux, so the committed file would never match the CI build.
    /// <summary>Returns a Provider's Company profile; only the signed-in Provider's own (Story 1.3, NFR8).</summary>
    /// <remarks>Another Provider's id returns the same <c>404 resource.not_found</c> as an id that does not exist: the response never confirms that an id exists. An id that is not a GUID matches no route (empty <c>404</c>).</remarks>
    [HttpGet("{id:guid}", Name = "GetProvider")]
    [ProducesResponseType<ProviderProfileResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<ProviderProfileResponse>> GetAsync(Guid id, CancellationToken cancellationToken)
    {
        var profile = await getProviderHandler.HandleAsync(new GetProviderQuery(id), cancellationToken);

        // Business data must not be stored by browsers or proxies; set for 404 too, so both answers look the same.
        Response.Headers.CacheControl = "no-store";

        return profile is null
            ? ApiProblems.ToResult(ApiProblems.NotFound())
            : ProviderProfileResponse.From(profile);
    }

    /// <summary>Saves the onboarding step after sign-up: the business name and the main phone (Story 1.5, P-02).</summary>
    /// <remarks>The phone becomes the first phone, replacing it if there is one; further phones stay. No version check: a retry is accepted and saves the same name and phone, and each save raises <c>version</c>. <c>409 resource.changed_elsewhere</c> comes only when 3 saves in a row collide with other saves of the same profile. Invalid fields return <c>validation.failed</c> with every field error at once; another Provider's id returns the same <c>404 resource.not_found</c> as a missing one.</remarks>
    [HttpPost("{id:guid}/onboarding", Name = "CompleteOnboarding")]
    [ProducesResponseType<ProviderProfileResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<ProviderProfileResponse>> PostOnboardingAsync(
        Guid id,
        OnboardingRequest request,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        // Business data must not be stored by browsers or proxies, on any answer.
        Response.Headers.CacheControl = "no-store";

        var result = await completeOnboardingHandler.HandleAsync(
            new CompleteOnboardingCommand(id, request.BusinessName, request.Phone),
            cancellationToken);

        return ToActionResult(result.Status, result.Profile, result.Errors);
    }

    /// <summary>Replaces the whole Company profile: name, phones, address and email (Story 1.5, P-21).</summary>
    /// <remarks>Send the <c>version</c> last read; an older one returns <c>409 resource.changed_elsewhere</c> and the client reloads. The phones are saved in the order sent and the address in its cleaned-up form; an address or email left out is cleared. The email is trimmed and saved as typed. Invalid fields return <c>validation.failed</c> with every field error at once; another Provider's id returns the same <c>404 resource.not_found</c> as a missing one.</remarks>
    [HttpPut("{id:guid}", Name = "UpdateProvider")]
    [ProducesResponseType<ProviderProfileResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<ProviderProfileResponse>> PutAsync(
        Guid id,
        UpdateProfileRequest request,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        // Business data must not be stored by browsers or proxies, on any answer.
        Response.Headers.CacheControl = "no-store";

        var result = await updateProfileHandler.HandleAsync(
            new UpdateProfileCommand(id, request.BusinessName, request.Phones, request.Address, request.Email, request.Version),
            cancellationToken);

        return ToActionResult(result.Status, result.Profile, result.Errors);
    }

    /// <summary>Replaces the Tax settings and the time zone (Story 1.8, P-23).</summary>
    /// <remarks>Send the <c>version</c> last read; an older one returns <c>409 resource.changed_elsewhere</c> and the client reloads. The version is shared with the Company profile, so a save on either screen makes the other one's older version out of date. A rate of 0 means no tax: the name is then ignored and saved as null. The answer is the full profile with <c>version</c> raised by 1. Invalid fields return <c>validation.failed</c> with every field error at once (<c>profile.tax_rate_required</c>, <c>profile.tax_rate_invalid</c>, <c>profile.tax_name_required</c>, <c>profile.too_long</c>, <c>profile.tax_name_invalid</c>, <c>profile.time_zone_invalid</c>); another Provider's id returns the same <c>404 resource.not_found</c> as a missing one.</remarks>
    [HttpPut("{id:guid}/tax-and-time-zone", Name = "UpdateTaxAndTimeZone")]
    [ProducesResponseType<ProviderProfileResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<ProviderProfileResponse>> PutTaxAndTimeZoneAsync(
        Guid id,
        UpdateTaxAndTimeZoneRequest request,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        // Business data must not be stored by browsers or proxies, on any answer.
        Response.Headers.CacheControl = "no-store";

        var result = await updateTaxAndTimeZoneHandler.HandleAsync(
            new UpdateTaxAndTimeZoneCommand(id, request.TaxName, request.TaxRate, request.TimeZoneId, request.Version),
            cancellationToken);

        return ToActionResult(result.Status, result.Profile, result.Errors);
    }

    /// <summary>Sets or replaces the Company logo (Story 1.7, P-21). Multipart form with the file in the field <c>logo</c>.</summary>
    /// <remarks>Only JPG and PNG, judged by the file itself and not by its Content-Type, up to 1 MB and 4096 px on each side; anything else (WebP, HEIC, GIF, an empty file, no file) returns <c>validation.failed</c> with <c>profile.logo_type_invalid</c> or <c>profile.logo_too_large</c> on the field <c>logo</c>, and nothing is stored. The answer is the full profile with <c>version</c> raised by 1 and a fresh <c>logoUrl</c>. No version is sent: the last upload wins; <c>409 resource.changed_elsewhere</c> comes only when another save of the profile lands in between. The previous logo is deleted. Limit: <c>RateLimiting:LogoUpload</c>. Another Provider's id returns the same <c>404 resource.not_found</c> as a missing one and stores nothing.</remarks>
    [HttpPut("{id:guid}/logo", Name = "UploadProviderLogo")]
    [EnableRateLimiting(LogoUploadRateLimitSettings.PolicyName)]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(LogoRequestSizeLimit)]
    [OverSizeLimitFieldError("logo", ErrorCodes.LogoTooLarge)]
    [ProducesResponseType<ProviderProfileResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status429TooManyRequests, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<ProviderProfileResponse>> PutLogoAsync(
        Guid id,
        [FromForm] UploadLogoRequest request,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        // Business data must not be stored by browsers or proxies, on any answer.
        Response.Headers.CacheControl = "no-store";

        await using var content = request.Logo?.OpenReadStream();
        var result = await uploadLogoHandler.HandleAsync(new UploadLogoCommand(id, content), cancellationToken);

        return ToActionResult(result.Status, result.Profile, result.Errors);
    }

    /// <summary>Removes the Company logo (Story 1.7, P-21).</summary>
    /// <remarks>The answer is the full profile with <c>logoUrl</c> null and <c>version</c> raised by 1. A Provider without a logo also gets <c>200</c> with the profile unchanged, version included. Another Provider's id returns the same <c>404 resource.not_found</c> as a missing one.</remarks>
    [HttpDelete("{id:guid}/logo", Name = "RemoveProviderLogo")]
    [ProducesResponseType<ProviderProfileResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<ProviderProfileResponse>> DeleteLogoAsync(Guid id, CancellationToken cancellationToken)
    {
        // Business data must not be stored by browsers or proxies, on any answer.
        Response.Headers.CacheControl = "no-store";

        var result = await removeLogoHandler.HandleAsync(new RemoveLogoCommand(id), cancellationToken);

        return ToActionResult(result.Status, result.Profile, []);
    }

    private static ActionResult<ProviderProfileResponse> ToActionResult(
        ProfileChangeStatus status,
        ProviderProfile? profile,
        IReadOnlyList<ProfileError> errors) =>
        status switch
        {
            ProfileChangeStatus.Saved => ProviderProfileResponse.From(profile!),
            // The validators already use the field names the client sent (businessName, phones[1], address, email, taxRate).
            ProfileChangeStatus.Invalid => ApiProblems.ToResult(ApiProblems.ValidationFailed(
                [.. errors.Select(error => new ApiFieldError(error.Field, error.Code))])),
            ProfileChangeStatus.NotFound => ApiProblems.ToResult(ApiProblems.NotFound()),
            ProfileChangeStatus.ChangedElsewhere => ApiProblems.ToResult(ApiProblems.Conflict()),
            _ => throw new InvalidOperationException($"Unknown {nameof(ProfileChangeStatus)}: {status}."),
        };
}