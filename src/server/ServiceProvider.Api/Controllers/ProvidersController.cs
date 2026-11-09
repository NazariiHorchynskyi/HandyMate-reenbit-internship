using Microsoft.AspNetCore.Mvc;

using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Providers.GetProvider;

namespace ServiceProvider.Api.Controllers;

[ApiController]
[Route("api/providers")]
public sealed class ProvidersController(GetProviderQueryHandler getProviderHandler) : ControllerBase
{
    /// <summary>Returns a Provider's Company profile; only the signed-in Provider's own (Story 1.3, NFR8).</summary>
    /// <remarks>
    /// Another Provider's id returns the same <c>404 resource.not_found</c> as an id that does not exist: the response
    /// never confirms that an id exists. An id that is not a GUID matches no route (empty <c>404</c>).
    /// </remarks>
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
}