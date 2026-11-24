using Microsoft.AspNetCore.Mvc;

using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Jobs.CreateJob;
using ServiceProvider.Application.Jobs.GetJob;

namespace ServiceProvider.Api.Controllers;

/// <summary>
/// Jobs of the signed-in Provider (Story 3.1, Design Note 3.1-T1a/T1b). The owner is always the signed-in Provider, from
/// the access token: no route or body names a Provider.
/// </summary>
/// <remarks>Stub (3.1-T1a): every action answers <c>501</c>. 3.1-T1b implements them.</remarks>
[ApiController]
[Route("api/jobs")]
public sealed class JobsController(
    CreateJobCommandHandler createJobHandler,
    GetJobQueryHandler getJobHandler) : ControllerBase
{
    private const string GetJobRoute = "GetJob";

    // The remarks stay on one line on purpose: a line break in them reaches openapi.json as \r\n on Windows
    // and \n on Linux, so the committed file would never match the CI build.
    /// <summary>Creates a Job of the signed-in Provider with its Visits (Story 3.1).</summary>
    /// <remarks>The answer is <c>201</c> with the Job (<c>status</c> <c>Active</c>, <c>version</c> 0, <c>createdOn</c> today in the Provider's time zone, the Visits sorted by date, then start time, then id) and its address in <c>Location</c>. Invalid fields return <c>validation.failed</c> with every field error at once (<c>job.*</c> and <c>visit.*</c> codes, each on the field it belongs to), and nothing is saved. A missing or another Provider's Customer is <c>job.customer_not_found</c> on <c>customerId</c>.</remarks>
    [HttpPost(Name = "CreateJob")]
    [ProducesResponseType<JobResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public Task<ActionResult<JobResponse>> PostAsync(CreateJobRequest request, CancellationToken cancellationToken) =>
        Task.FromResult<ActionResult<JobResponse>>(NotImplementedYet());

    /// <summary>Returns one Job with its Visits; only the signed-in Provider's own Jobs (Story 3.1).</summary>
    /// <remarks>The same body as the create answer. Another Provider's Job returns the same <c>404 resource.not_found</c> as an id that does not exist: the response never confirms that an id exists. An id that is not a GUID matches no route (empty <c>404</c>).</remarks>
    [HttpGet("{id:guid}", Name = GetJobRoute)]
    [ProducesResponseType<JobResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public Task<ActionResult<JobResponse>> GetAsync(Guid id, CancellationToken cancellationToken) =>
        Task.FromResult<ActionResult<JobResponse>>(NotImplementedYet());

    private ObjectResult NotImplementedYet()
    {
        // Keeps the constructor contract without a "parameter is unread" warning until 3.1-T1b uses the handlers.
        _ = (createJobHandler, getJobHandler);
        return StatusCode(StatusCodes.Status501NotImplemented, null);
    }
}