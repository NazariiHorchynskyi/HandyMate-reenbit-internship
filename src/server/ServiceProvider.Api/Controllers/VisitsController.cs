using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;

using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Jobs.ListVisitsOnDate;

namespace ServiceProvider.Api.Controllers;

/// <summary>
/// The signed-in Provider's Visits across Jobs (Story 3.3, Design Note 3.3-T4). The owner is always the signed-in
/// Provider, from the access token: no route or query names a Provider.
/// </summary>
[ApiController]
[Route("api/visits")]
public sealed class VisitsController(ListVisitsOnDateQueryHandler listVisitsHandler) : ControllerBase
{
    // The remarks stay on one line on purpose: a line break in them reaches openapi.json as \r\n on Windows
    // and \n on Linux, so the committed file would never match the CI build.
    /// <summary>Lists the signed-in Provider's Visits dated the day before, the given day and the next day, on every Job (Story 3.3).</summary>
    /// <remarks>The answer covers three days, not one: the Visits dated the day before <c>date</c>, on <c>date</c> and the next day, so a Visit that runs past midnight is found from either day. Each Visit has its <c>visitId</c>, its <c>jobId</c>, its own <c>date</c> and its local start and end times; an end time earlier than the start time means the next day. They are sorted by date, then start time, then Job id and Visit id. A Provider with no Visits in those days gets an empty list. A missing or malformed <c>date</c> returns <c>400 validation.failed</c>.</remarks>
    /// <param name="date">The picked day, e.g. <c>2026-11-25</c>.</param>
    /// <param name="cancellationToken">Cancels the read when the request is aborted.</param>
    [HttpGet(Name = "ListVisits")]
    [ProducesResponseType<IReadOnlyList<DayVisitResponse>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<IReadOnlyList<DayVisitResponse>>> ListAsync(
        [FromQuery, BindRequired] DateOnly date,
        CancellationToken cancellationToken)
    {
        // The Provider's schedule must not be stored by browsers or proxies.
        Response.Headers.CacheControl = "no-store";

        var visits = await listVisitsHandler.HandleAsync(new ListVisitsOnDateQuery(date), cancellationToken);

        return visits.Select(DayVisitResponse.From).ToList();
    }
}