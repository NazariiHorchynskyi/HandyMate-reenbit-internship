using Microsoft.AspNetCore.Mvc;

using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Home.GetHome;

namespace ServiceProvider.Api.Controllers;

/// <summary>The Home screen of the signed-in Provider (Story 3.8, Design Note 3.8-T1). The owner is always the signed-in Provider, from the access token.</summary>
[ApiController]
[Route("api/home")]
public sealed class HomeController(GetHomeQueryHandler getHomeHandler) : ControllerBase
{
    // The remarks stay on one line on purpose: a line break in them reaches openapi.json as \r\n on Windows
    // and \n on Linux, so the committed file would never match the CI build.
    /// <summary>Returns what the Home screen shows: the Provider's local date, the business name, whether any Job exists and the upcoming Visits (Story 3.8).</summary>
    /// <remarks>Never cached (<c>Cache-Control: no-store</c>). <c>today</c> is the Provider's local date; <c>businessName</c> is null until the Provider sets one; <c>hasJobs</c> is true for a Job in any status; <c>visits</c> holds the Visits of Active Jobs from today to the day after tomorrow that are not over (a Visit is over once its end, a day later when the end is earlier than the start, is at or before now), by date, start time, the order entered and id, with no limit; empty when none. There are no parameters.</remarks>
    [HttpGet(Name = "GetHome")]
    [ProducesResponseType<HomeResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<HomeResponse>> GetAsync(CancellationToken cancellationToken)
    {
        Response.Headers.CacheControl = "no-store";

        return HomeResponse.From(await getHomeHandler.HandleAsync(new GetHomeQuery(), cancellationToken));
    }
}