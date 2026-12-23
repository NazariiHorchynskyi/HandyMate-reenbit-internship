using Microsoft.AspNetCore.Mvc;

using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Jobs;
using ServiceProvider.Application.Jobs.AddVisit;
using ServiceProvider.Application.Jobs.CancelJob;
using ServiceProvider.Application.Jobs.CreateJob;
using ServiceProvider.Application.Jobs.DeleteJob;
using ServiceProvider.Application.Jobs.DeleteVisit;
using ServiceProvider.Application.Jobs.GetJob;
using ServiceProvider.Application.Jobs.ListJobs;
using ServiceProvider.Application.Jobs.MoveToActive;
using ServiceProvider.Application.Jobs.UpdateJob;
using ServiceProvider.Application.Jobs.UpdateVisit;

namespace ServiceProvider.Api.Controllers;

/// <summary>
/// Jobs of the signed-in Provider and their Visits (Stories 3.1, 3.3, 3.5 and 3.6, Design Notes 3.1-T1a/T1b, 3.3-T1a/T1b, 3.5-T1a/T1b and 3.6-T1). The owner is always the signed-in Provider, from
/// the access token: no route or body names a Provider.
/// </summary>
[ApiController]
[Route("api/jobs")]
public sealed class JobsController(
    CreateJobCommandHandler createJobHandler,
    GetJobQueryHandler getJobHandler,
    AddVisitCommandHandler addVisitHandler,
    UpdateVisitCommandHandler updateVisitHandler,
    DeleteVisitCommandHandler deleteVisitHandler,
    CancelJobCommandHandler cancelJobHandler,
    MoveToActiveCommandHandler moveToActiveHandler,
    UpdateJobCommandHandler updateJobHandler,
    DeleteJobCommandHandler deleteJobHandler,
    ListJobsQueryHandler listJobsHandler) : ControllerBase
{
    // Internal: ExpensesController answers an added Expense with the Job's address too.
    internal const string GetJobRoute = "GetJob";

    // The remarks stay on one line on purpose: a line break in them reaches openapi.json as \r\n on Windows
    // and \n on Linux, so the committed file would never match the CI build.
    /// <summary>Creates a Job of the signed-in Provider with its Visits (Story 3.1).</summary>
    /// <remarks>The answer is <c>201</c> with the Job (<c>status</c> <c>Active</c>, <c>version</c> 0, <c>createdOn</c> today in the Provider's time zone, the Visits sorted by date, then start time, then the order they were entered in) and its address in <c>Location</c>. Invalid fields return <c>validation.failed</c> with every field error at once (<c>job.*</c> and <c>visit.*</c> codes, each on the field it belongs to), and nothing is saved. A Visit that would already be over in the Provider's time zone (its day and its end have both passed) is <c>visit.date_in_past</c>, the same rule as for an added Visit; an end time earlier than the start time means the next day, so only an end equal to the start is <c>visit.end_not_after_start</c>. A missing or another Provider's Customer is <c>job.customer_not_found</c> on <c>customerId</c>, checked only when every other field is valid.</remarks>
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
            CreateJobStatus.Invalid => ValidationFailed(result.Errors),
            _ => throw new InvalidOperationException($"Unknown {nameof(CreateJobStatus)}: {result.Status}."),
        };
    }

    /// <summary>Returns every Job of the signed-in Provider with the Provider's local date, for the Jobs screen (Story 3.7).</summary>
    /// <remarks>No paging and no search: <c>items</c> holds every Job, by creation day, newest first; Jobs of the same day in a stable order, each with <c>nextVisit</c> (the earliest Visit not yet over in the Provider's time zone; a Visit is over once its end, a day later when the end is earlier than the start, is at or before now) or, when every Visit is over, <c>lastVisit</c> (the latest by date, start time and the order entered); <c>today</c> is the Provider's local date.</remarks>
    [HttpGet(Name = "ListJobs")]
    [ProducesResponseType<JobListResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<JobListResponse>> ListAsync(CancellationToken cancellationToken)
    {
        Response.Headers.CacheControl = "no-store";

        return JobListResponse.From(await listJobsHandler.HandleAsync(new ListJobsQuery(), cancellationToken));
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

    /// <summary>Edits the description and the address of a Job of the signed-in Provider (Story 3.6).</summary>
    /// <remarks>Send the <c>version</c> last read; an older one returns <c>409 resource.changed_elsewhere</c> and the client reloads. The answer is <c>200</c> with the whole Job: the trimmed description, the cleaned-up address (null when empty), <c>version</c> raised by 1; the Customer, the Visits and the status are not changed. A new description or address also raises the <c>version</c> of the Job's open Estimate and Invoice, which show them. Invalid fields return <c>validation.failed</c> with every field error at once (the rules of a new Job: <c>job.description_*</c> on <c>description</c>, <c>job.address_*</c> on <c>address</c>), checked before anything is loaded. A Canceled Job is <c>400 validation.failed</c> with <c>job.locked</c> on <c>id</c>, a Completed Job with <c>job.completed_locked</c> on <c>id</c>, answered after not found and an older <c>version</c>; nothing is saved. An error on <c>id</c> is the Job's state, not the Provider's input: the client reads the Job again instead of showing it on a field. A save that lost a race with another device returns <c>409 resource.changed_elsewhere</c>. Another Provider's Job returns the same <c>404 resource.not_found</c> as a missing one, and so does a Job deleted on another device right after the edit was saved.</remarks>
    [HttpPut("{id:guid}", Name = "UpdateJob")]
    [ProducesResponseType<JobResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<JobResponse>> PutAsync(Guid id, UpdateJobRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        Response.Headers.CacheControl = "no-store";

        return ToActionResult(await updateJobHandler.HandleAsync(
            new UpdateJobCommand(id, request.Description, request.Address, request.Version),
            cancellationToken));
    }

    /// <summary>Deletes a Job of the signed-in Provider with its Visits, for good (Story 3.6).</summary>
    /// <remarks>No body and no <c>version</c>. The answer is <c>204</c>; the Job and its Visits are deleted in one save, and the Customer is kept. A Canceled Job is <c>400 validation.failed</c> with <c>job.locked</c> on <c>id</c>, a Completed Job with <c>job.completed_locked</c> on <c>id</c>, and a Job the delete guard refuses with <c>job.cannot_be_deleted</c> on <c>id</c> (the lock codes come first); nothing is deleted. The read's <c>canBeDeleted</c> tells beforehand whether the delete is allowed. A save that lost a race with another device returns <c>409 resource.changed_elsewhere</c>. A Job that does not exist, was already deleted, or belongs to another Provider returns the same <c>404 resource.not_found</c>.</remarks>
    [HttpDelete("{id:guid}", Name = "DeleteJob")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<IActionResult> DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        Response.Headers.CacheControl = "no-store";

        var result = await deleteJobHandler.HandleAsync(new DeleteJobCommand(id), cancellationToken);

        return result.Status switch
        {
            JobDeleteStatus.Deleted => NoContent(),
            // A refused delete names id, the route parameter.
            JobDeleteStatus.Invalid => ValidationFailed(result.Errors),
            JobDeleteStatus.NotFound => ApiProblems.ToResult(ApiProblems.NotFound()),
            JobDeleteStatus.ChangedElsewhere => ApiProblems.ToResult(ApiProblems.Conflict()),
            _ => throw new InvalidOperationException($"Unknown {nameof(JobDeleteStatus)}: {result.Status}."),
        };
    }

    /// <summary>Adds a Visit to a Job of the signed-in Provider (Story 3.3).</summary>
    /// <remarks>All four fields are required. An end time earlier than the start time means the next day, so only an end equal to the start is <c>visit.end_not_after_start</c>. A Visit that would already be over in the Provider's time zone (its day and its end have both passed) is <c>visit.date_in_past</c> on <c>date</c>, so today is fine at any time of day. The answer is <c>201</c> with the Visit (<c>version</c> 0) and the Job's address in <c>Location</c>. A Visit that overlaps another is saved. Invalid fields return <c>validation.failed</c> with every field error at once (<c>visit.*</c> codes, each on the plain field name: <c>date</c>, <c>startTime</c>, <c>endTime</c>, <c>purpose</c>), and nothing is saved. A Job that already has 5 Visits returns <c>400 validation.failed</c> with <c>job.too_many_visits</c> on <c>visits</c>. Adding a Visit raises the Job's <c>version</c> by 1, so the client reads the Job again; a save that lost a race with another device returns <c>409 resource.changed_elsewhere</c>. Another Provider's Job returns the same <c>404 resource.not_found</c> as a missing one. A Completed or Canceled Job locks its Visits: <c>400 validation.failed</c> with <c>job.locked</c> on <c>jobId</c>, answered after field validation, not found and before every other Job rule.</remarks>
    [HttpPost("{jobId:guid}/visits", Name = "AddVisit")]
    [ProducesResponseType<VisitResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<VisitResponse>> PostVisitAsync(Guid jobId, AddVisitRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        Response.Headers.CacheControl = "no-store";

        var result = await addVisitHandler.HandleAsync(
            new AddVisitCommand(jobId, new VisitCardInput(request.Date, request.StartTime, request.EndTime, request.Purpose)),
            cancellationToken);

        if (result.Status == VisitChangeStatus.Saved)
        {
            // The Visit has no address of its own: it is read with its Job.
            return CreatedAtRoute(GetJobRoute, new { id = jobId }, VisitResponse.From(result.Visit!));
        }

        return ToActionResult(result);
    }

    /// <summary>Replaces every field of a Visit (Story 3.3).</summary>
    /// <remarks>Send the <c>version</c> last read; an older one returns <c>409 resource.changed_elsewhere</c> and the client reloads. The answer is the Visit with <c>version</c> raised by 1; the Job's <c>version</c> does not change. Invalid fields return <c>validation.failed</c> with every field error at once, with the rules of the add body (a Visit that would already be over is <c>visit.date_in_past</c> on <c>date</c>). A Visit that is over (its day and its end have both passed in the Provider's time zone; 11:00 PM to 1:00 AM stays editable until 1:00 AM the next day) is view only: <c>400 validation.failed</c> with <c>visit.past_locked</c> on <c>visitId</c>. A Job or Visit that does not exist, is another Job's, or belongs to another Provider returns the same <c>404 resource.not_found</c>. A Completed or Canceled Job locks its Visits: <c>400 validation.failed</c> with <c>job.locked</c> on <c>jobId</c>, answered after field validation, not found, an older <c>version</c> and before <c>visit.past_locked</c>.</remarks>
    [HttpPut("{jobId:guid}/visits/{visitId:guid}", Name = "UpdateVisit")]
    [ProducesResponseType<VisitResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<VisitResponse>> PutVisitAsync(
        Guid jobId,
        Guid visitId,
        UpdateVisitRequest request,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        Response.Headers.CacheControl = "no-store";

        var result = await updateVisitHandler.HandleAsync(
            new UpdateVisitCommand(
                jobId,
                visitId,
                new VisitCardInput(request.Date, request.StartTime, request.EndTime, request.Purpose),
                request.Version),
            cancellationToken);

        return ToActionResult(result);
    }

    /// <summary>Deletes a Visit of a Job for good (Story 3.3).</summary>
    /// <remarks>No body and no <c>version</c>. The answer is <c>204</c>. The only Visit of a Job cannot be deleted (<c>400 validation.failed</c> with <c>job.visits_required</c> on <c>visits</c>), and neither can a Visit that is over, its day and its end having both passed in the Provider's time zone (<c>visit.past_locked</c> on <c>visitId</c>, answered first). Deleting a Visit raises the Job's <c>version</c> by 1, so the client reads the Job again; a save that lost a race with another device returns <c>409 resource.changed_elsewhere</c>. A Job or Visit that does not exist, was already deleted, is another Job's, or belongs to another Provider returns the same <c>404 resource.not_found</c>. A Completed or Canceled Job locks its Visits: <c>400 validation.failed</c> with <c>job.locked</c> on <c>jobId</c>, answered after not found and before <c>visit.past_locked</c> and <c>job.visits_required</c>.</remarks>
    [HttpDelete("{jobId:guid}/visits/{visitId:guid}", Name = "DeleteVisit")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<IActionResult> DeleteVisitAsync(Guid jobId, Guid visitId, CancellationToken cancellationToken)
    {
        Response.Headers.CacheControl = "no-store";

        var result = await deleteVisitHandler.HandleAsync(new DeleteVisitCommand(jobId, visitId), cancellationToken);

        return result.Status switch
        {
            VisitDeleteStatus.Deleted => NoContent(),
            VisitDeleteStatus.Invalid => ValidationFailed(result.Errors),
            VisitDeleteStatus.NotFound => ApiProblems.ToResult(ApiProblems.NotFound()),
            VisitDeleteStatus.ChangedElsewhere => ApiProblems.ToResult(ApiProblems.Conflict()),
            _ => throw new InvalidOperationException($"Unknown {nameof(VisitDeleteStatus)}: {result.Status}."),
        };
    }

    /// <summary>Cancels an Active Job of the signed-in Provider (Story 3.5).</summary>
    /// <remarks>Send the <c>version</c> last read; an older one returns <c>409 resource.changed_elsewhere</c> and the client reloads. The answer is <c>200</c> with the whole Job: <c>status</c> <c>Canceled</c>, <c>canceledOn</c> today in the Provider's time zone, <c>version</c> raised by 1; the Visits are not changed and nothing is sent to the Customer. A Completed Job is <c>400 validation.failed</c> with <c>job.completed_locked</c> on <c>id</c>, a Job that is already Canceled with <c>job.already_canceled</c> on <c>id</c>; nothing is saved. A save that lost a race with another device returns <c>409 resource.changed_elsewhere</c>. Another Provider's Job returns the same <c>404 resource.not_found</c> as a missing one.</remarks>
    [HttpPost("{id:guid}/cancel", Name = "CancelJob")]
    [ProducesResponseType<JobResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<JobResponse>> CancelAsync(Guid id, CancelJobRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        Response.Headers.CacheControl = "no-store";

        return ToActionResult(await cancelJobHandler.HandleAsync(new CancelJobCommand(id, request.Version), cancellationToken));
    }

    /// <summary>Moves a Canceled Job of the signed-in Provider back to Active (Story 3.5).</summary>
    /// <remarks>Send the <c>version</c> last read; an older one returns <c>409 resource.changed_elsewhere</c> and the client reloads. The answer is <c>200</c> with the whole Job: <c>status</c> <c>Active</c>, <c>canceledOn</c> null, <c>version</c> raised by 1; the Visits are not changed. A Job that is not Canceled (Active or Completed) is <c>400 validation.failed</c> with <c>job.not_canceled</c> on <c>id</c>; nothing is saved. A save that lost a race with another device returns <c>409 resource.changed_elsewhere</c>. Another Provider's Job returns the same <c>404 resource.not_found</c> as a missing one.</remarks>
    [HttpPost("{id:guid}/move-to-active", Name = "MoveToActive")]
    [ProducesResponseType<JobResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<JobResponse>> MoveToActiveAsync(Guid id, MoveToActiveRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        Response.Headers.CacheControl = "no-store";

        return ToActionResult(await moveToActiveHandler.HandleAsync(new MoveToActiveCommand(id, request.Version), cancellationToken));
    }

    private static ActionResult<JobResponse> ToActionResult(JobChangeResult result) =>
        result.Status switch
        {
            JobChangeStatus.Changed => JobResponse.From(result.Job!),
            // A refused status change or edit names id, the route parameter; invalid edit fields name description or address.
            JobChangeStatus.Invalid => ValidationFailed(result.Errors),
            JobChangeStatus.NotFound => ApiProblems.ToResult(ApiProblems.NotFound()),
            JobChangeStatus.ChangedElsewhere => ApiProblems.ToResult(ApiProblems.Conflict()),
            _ => throw new InvalidOperationException($"Unknown {nameof(JobChangeStatus)}: {result.Status}."),
        };

    private static ObjectResult ValidationFailed(IReadOnlyList<JobError> errors) =>
        ApiProblems.ToResult(ApiProblems.ValidationFailed([.. errors.Select(error => new ApiFieldError(error.Field, error.Code))]));

    private static ActionResult<VisitResponse> ToActionResult(VisitChangeResult result) =>
        result.Status switch
        {
            VisitChangeStatus.Saved => VisitResponse.From(result.Visit!),
            // The validator already uses the field names the client sent (date, startTime, endTime, purpose), and a Job rule
            // names visits or visitId.
            VisitChangeStatus.Invalid => ValidationFailed(result.Errors),
            VisitChangeStatus.NotFound => ApiProblems.ToResult(ApiProblems.NotFound()),
            VisitChangeStatus.ChangedElsewhere => ApiProblems.ToResult(ApiProblems.Conflict()),
            _ => throw new InvalidOperationException($"Unknown {nameof(VisitChangeStatus)}: {result.Status}."),
        };

    private CreatedAtRouteResult CreatedJob(JobResponse job) => CreatedAtRoute(GetJobRoute, new { id = job.Id }, job);
}