using Microsoft.AspNetCore.Mvc;

using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Providers.CompleteOnboarding;
using ServiceProvider.Application.Providers.GetProvider;
using ServiceProvider.Application.Providers.UpdateProfile;

namespace ServiceProvider.Api.Controllers;

[ApiController]
[Route("api/providers")]
public sealed class ProvidersController(
    GetProviderQueryHandler getProviderHandler,
    CompleteOnboardingCommandHandler completeOnboardingHandler,
    UpdateProfileCommandHandler updateProfileHandler) : ControllerBase
{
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

    /// <summary>Replaces the whole Company profile: name, phones and address (Story 1.5, P-21).</summary>
    /// <remarks>Send the <c>version</c> last read; an older one returns <c>409 resource.changed_elsewhere</c> and the client reloads. The phones are saved in the order sent; a field left out is cleared. Invalid fields return <c>validation.failed</c> with every field error at once; another Provider's id returns the same <c>404 resource.not_found</c> as a missing one.</remarks>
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

        var address = request.Address is { } dto
            ? new ProfileAddressInput(dto.Street, dto.Apartment, dto.City, dto.State, dto.Zip)
            : null;
        var result = await updateProfileHandler.HandleAsync(
            new UpdateProfileCommand(id, request.BusinessName, request.Phones, address, request.Version),
            cancellationToken);

        return ToActionResult(result.Status, result.Profile, result.Errors);
    }

    private static ActionResult<ProviderProfileResponse> ToActionResult(
        ProfileChangeStatus status,
        ProviderProfile? profile,
        IReadOnlyList<ProfileError> errors) =>
        status switch
        {
            ProfileChangeStatus.Saved => ProviderProfileResponse.From(profile!),
            // The validator already uses the field names the client sent (businessName, phones[1], address.zip).
            ProfileChangeStatus.Invalid => ApiProblems.ToResult(ApiProblems.ValidationFailed(
                [.. errors.Select(error => new ApiFieldError(error.Field, error.Code))])),
            ProfileChangeStatus.NotFound => ApiProblems.ToResult(ApiProblems.NotFound()),
            ProfileChangeStatus.ChangedElsewhere => ApiProblems.ToResult(ApiProblems.Conflict()),
            _ => throw new InvalidOperationException($"Unknown {nameof(ProfileChangeStatus)}: {status}."),
        };
}