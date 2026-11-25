using Microsoft.AspNetCore.Mvc;

using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Jobs;
using ServiceProvider.Application.Jobs.CreateJob;
using ServiceProvider.Application.Jobs.GetJob;

namespace ServiceProvider.Api.Controllers;

/// <summary>
/// Jobs of the signed-in Provider (Story 3.1, Design Note 3.1-T1a/T1b). The owner is always the signed-in Provider, from
/// the access token: no route or body names a Provider.
/// </summary>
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
    /// <remarks>The answer is <c>201</c> with the Job (<c>status</c> <c>Active</c>, <c>version</c> 0, <c>createdOn</c> today in the Provider's time zone, the Visits sorted by date, then start time, then the order they were entered in) and its address in <c>Location</c>. Invalid fields return <c>validation.failed</c> with every field error at once (<c>job.*</c> and <c>visit.*</c> codes, each on the field it belongs to), and nothing is saved. A Visit dated before today in the Provider's time zone is <c>visit.date_in_past</c>; an end time earlier than the start time means the next day, so only an end equal to the start is <c>visit.end_not_after_start</c>, and a Visit longer than 23 hours is <c>visit.duration_too_long</c>. A missing or another Provider's Customer is <c>job.customer_not_found</c> on <c>customerId</c>, checked only when every other field is valid.</remarks>
    [HttpPost(Name = "CreateJob")]
    [ProducesResponseType<JobResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<JobResponse>> PostAsync(CreateJobRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        Response.Headers.CacheControl = "no-store";

        // A null Visit stays null, so its errors keep its index.
        var input = new JobInput(
            request.CustomerId,
            request.Address,
            request.Description,
            request.Visits?.Select(visit => visit is null
                ? null
                : new VisitCardInput(visit.Date, visit.StartTime, visit.EndTime, visit.Purpose)).ToList());
        var result = await createJobHandler.HandleAsync(new CreateJobCommand(input), cancellationToken);

        return result.Status switch
        {
            CreateJobStatus.Created => CreatedJob(JobResponse.From(result.Job!)),
            // The validator already uses the field names the client sent (customerId, visits[0].date, ...).
            CreateJobStatus.Invalid => ApiProblems.ToResult(ApiProblems.ValidationFailed(
                [.. result.Errors.Select(error => new ApiFieldError(error.Field, error.Code))])),
            _ => throw new InvalidOperationException($"Unknown {nameof(CreateJobStatus)}: {result.Status}."),
        };
    }

    /// <summary>Returns one Job with its Visits; only the signed-in Provider's own Jobs (Story 3.1).</summary>
    /// <remarks>The same body as the create answer. Another Provider's Job returns the same <c>404 resource.not_found</c> as an id that does not exist: the response never confirms that an id exists. An id that is not a GUID matches no route (empty <c>404</c>).</remarks>
    [HttpGet("{id:guid}", Name = GetJobRoute)]
    [ProducesResponseType<JobResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<JobResponse>> GetAsync(Guid id, CancellationToken cancellationToken)
    {
        // Set for 404 too, so both answers look the same.
        Response.Headers.CacheControl = "no-store";

        var job = await getJobHandler.HandleAsync(new GetJobQuery(id), cancellationToken);

        return job is null
            ? ApiProblems.ToResult(ApiProblems.NotFound())
            : JobResponse.From(job);
    }

    private CreatedAtRouteResult CreatedJob(JobResponse job) => CreatedAtRoute(GetJobRoute, new { id = job.Id }, job);
}