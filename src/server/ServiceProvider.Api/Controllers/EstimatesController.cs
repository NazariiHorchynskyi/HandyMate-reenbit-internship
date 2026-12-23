using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;

using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Estimates.CreateEstimate;
using ServiceProvider.Application.Estimates.DeleteEstimate;
using ServiceProvider.Application.Estimates.GenerateEstimateLink;
using ServiceProvider.Application.Estimates.GetEstimate;
using ServiceProvider.Application.Estimates.ListEstimates;
using ServiceProvider.Application.Estimates.ReviseEstimate;
using ServiceProvider.Application.Estimates.UpdateEstimate;

namespace ServiceProvider.Api.Controllers;

/// <summary>
/// Estimates of the signed-in Provider's Jobs (Story 4.1, Design Note 4.1-T1). The owner is always the signed-in Provider,
/// from the access token: no route or body names a Provider.
/// </summary>
[ApiController]
public sealed class EstimatesController(
    CreateEstimateCommandHandler createEstimateHandler,
    GetEstimateQueryHandler getEstimateHandler,
    UpdateEstimateCommandHandler updateEstimateHandler,
    DeleteEstimateCommandHandler deleteEstimateHandler,
    GenerateEstimateLinkCommandHandler generateEstimateLinkHandler,
    ListEstimatesQueryHandler listEstimatesHandler,
    ReviseEstimateCommandHandler reviseEstimateHandler) : ControllerBase
{
    private const string GetEstimateRoute = "GetEstimate";

    // A valid body is at most about 14 KB: 20 items × (a 100-character name sent fully as \uXXXX escapes, 600 bytes, plus about
    // 100 bytes of keys and other values). 64 KB leaves room for whitespace and a later field; a body over it is refused
    // (400 validation.failed without field errors) before it is read.
    private const long CreateRequestSizeLimit = 64 * 1024;

    // The remarks stay on one line on purpose: a line break in them reaches openapi.json as \r\n on Windows
    // and \n on Linux, so the committed file would never match the CI build.
    /// <summary>Makes the Draft Estimate of a Job of the signed-in Provider from its Line items (Story 4.1).</summary>
    /// <remarks>The answer is <c>201</c> with the Estimate (<c>status</c> <c>Draft</c>, <c>version</c> 0, the next number of the Provider such as <c>E-0001</c>, <c>createdOn</c> today in the Provider's time zone, the current details of the Job and the Customer (nothing is copied while the Estimate is open), the items in the order sent, the <c>company</c> block read live from the profile, and the stored money: <c>subtotal</c> (the sum of unit price times quantity), <c>taxName</c>, <c>taxRate</c> and <c>tax</c> (the Provider's Tax settings copied at this moment, the tax rounded half-up to the cent and counted on the Taxable items only) and <c>total</c> = subtotal plus tax; with no Taxable item <c>taxName</c>, <c>taxRate</c> and <c>tax</c> are null and <c>total</c> equals <c>subtotal</c>) and its address in <c>Location</c>. A Job has at most one Estimate. The checks run in this order: a missing or another Provider's Job is <c>404 resource.not_found</c>; a Canceled Job is <c>400 validation.failed</c> with <c>job.locked</c> on <c>jobId</c>; a Completed Job is <c>job.completed_locked</c> on <c>jobId</c>; a Job that already has an Estimate, or a second tap on the same Job, is <c>409 estimate.already_exists</c>; a Job that has an Invoice is <c>400 validation.failed</c> with <c>job.invoiced</c> on <c>jobId</c>, and nothing is saved and no number is used (an Invoice saved at the same moment gives the same answer); no Line item is <c>estimate.items_required</c> on <c>items</c>; more than 20 is <c>estimate.too_many_items</c> on <c>items</c>, without item field errors; then every bad Line item field is reported at once on <c>items[i].field</c> (<c>estimate.item_*</c> codes: quantity 1 to 999, unit price 0 to 999999.99 with at most 2 decimals, name trimmed on one line up to 100 characters), and nothing is saved; last, when every item field is valid, a Taxable Line item while the Provider's tax rate is 0 (not set up, or 0%) is <c>estimate.tax_rate_required</c> on <c>items</c> ("Set up your tax rate in Settings."), and nothing is saved and no number is used; with no Taxable item and a rate of 0 the Estimate is saved. A save that lost, because the Provider or the Job changed after it was read (a profile edit, or another Estimate made at the same moment), is told by reading the Job again, in this order: gone is <c>404 resource.not_found</c>; Canceled is <c>400 validation.failed</c> with <c>job.locked</c> on <c>jobId</c>; Completed is <c>job.completed_locked</c> on <c>jobId</c>; an Invoice that won is <c>job.invoiced</c> on <c>jobId</c>; a double tap, or an Estimate that won, is still <c>409 estimate.already_exists</c>; otherwise <c>409 resource.changed_elsewhere</c> (for example a Visit or the description edited on another device at the same moment), which is not repeated, so the client reads again; the number is not used by a save that failed. The save checks the Job's <c>version</c> but does not raise it, so making an Estimate does not change the Job's <c>version</c>.</remarks>
    [HttpPost("api/jobs/{jobId:guid}/estimates", Name = "CreateEstimate")]
    [RequestSizeLimit(CreateRequestSizeLimit)]
    [ProducesResponseType<EstimateResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<EstimateResponse>> PostAsync(Guid jobId, CreateEstimateRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        Response.Headers.CacheControl = "no-store";

        var result = await createEstimateHandler.HandleAsync(
            new CreateEstimateCommand(jobId, LineItemRequest.ToInputs(request.Items)),
            cancellationToken);

        return ToActionResult(result);
    }

    /// <summary>Returns every Estimate of the signed-in Provider, of every status, for the Estimates tab (Story 4.13).</summary>
    /// <remarks>No paging and no search: <c>items</c> holds every Estimate, by the day made, newest first; Estimates of the same day by number, highest first. Each row has the number, status, day made, stored total (tax included), the Job id, and the Job title, Customer name and address to show (<c>address</c> is null when none): the current ones for a <c>Draft</c> or <c>NotApproved</c> Estimate, the kept ones for an <c>Approved</c> or <c>Canceled</c> one (a cancel after an approval keeps the details of the approval); no Line items. A Provider with no Estimates gets an empty <c>items</c>.</remarks>
    [HttpGet("api/estimates", Name = "ListEstimates")]
    [ProducesResponseType<EstimateListResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<EstimateListResponse>> ListAsync(CancellationToken cancellationToken)
    {
        Response.Headers.CacheControl = "no-store";

        return EstimateListResponse.From(await listEstimatesHandler.HandleAsync(new ListEstimatesQuery(), cancellationToken));
    }

    /// <summary>Returns one Estimate with its Line items and the company block; only the signed-in Provider's own Estimates (Story 4.1).</summary>
    /// <remarks>The same body as the create answer, with the company block (logo link, business name, phones, address) read live. The Job's description and address and the Customer's name and phone are the current ones while the Estimate is <c>Draft</c> or <c>NotApproved</c>; an <c>Approved</c> or <c>Canceled</c> one shows the ones kept at the approval, or at the cancel when it was never approved (a cancel after an approval keeps the details of the approval), and Move to Active brings back the current ones. Another Provider's Estimate returns the same <c>404 resource.not_found</c> as an id that does not exist: the response never confirms that an id exists. An id that is not a GUID matches no route (empty <c>404</c>).</remarks>
    [HttpGet("api/estimates/{id:guid}", Name = GetEstimateRoute)]
    [ProducesResponseType<EstimateResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<EstimateResponse>> GetAsync(Guid id, CancellationToken cancellationToken)
    {
        // Set for 404 too, so both answers look the same.
        Response.Headers.CacheControl = "no-store";

        var estimate = await getEstimateHandler.HandleAsync(new GetEstimateQuery(id), cancellationToken);

        return estimate is null
            ? ApiProblems.ToResult(ApiProblems.NotFound())
            : EstimateResponse.From(estimate);
    }

    /// <summary>Replaces the Line items of a Draft Estimate of the signed-in Provider and works out the tax and totals again (Story 4.4).</summary>
    /// <remarks>Send the full list of <c>items</c> and the <c>version</c> last read. The answer is <c>200</c> with the Estimate read back (the same body as the read): the items in the order sent with new ids, the tax name and rate copied from the Provider's current Tax settings (null with no Taxable item), <c>subtotal</c>, <c>tax</c> and <c>total</c> worked out as for a new Estimate, and <c>version</c> raised by 1; the number, <c>createdOn</c>, the Job and <c>status</c> do not change, and neither does any number of the Provider. The checks run in this order: a missing or another Provider's Estimate is <c>404 resource.not_found</c>; a <c>version</c> older than the Estimate's is <c>409 resource.changed_elsewhere</c>; an Estimate that is not a Draft (Approved, Not approved or Canceled) is <c>400 validation.failed</c> with <c>estimate.not_draft</c> on <c>id</c> (the Estimate's state: the client reads it again); a Draft whose Job has an Invoice (after Cancel job and Move to Active) is <c>400 validation.failed</c> with <c>estimate.invoiced</c> on <c>id</c>; no Line item is <c>estimate.items_required</c> on <c>items</c>; more than 20 is <c>estimate.too_many_items</c> on <c>items</c>, without item field errors; then every bad Line item field is reported at once on <c>items[i].field</c> (the rules of a new Estimate); last, when every item field is valid, a Taxable Line item while the Provider's tax rate is 0 is <c>estimate.tax_rate_required</c> on <c>items</c>. Nothing is saved on an error and the old items stay. A body without <c>version</c>, or with it as text, is <c>400 validation.failed</c> without field errors. A save that lost a race with another change of the Estimate is <c>409 resource.changed_elsewhere</c> and is not repeated.</remarks>
    [HttpPut("api/estimates/{id:guid}", Name = "UpdateEstimate")]
    [RequestSizeLimit(CreateRequestSizeLimit)]
    [ProducesResponseType<EstimateResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<EstimateResponse>> PutAsync(Guid id, UpdateEstimateRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        Response.Headers.CacheControl = "no-store";

        var result = await updateEstimateHandler.HandleAsync(
            new UpdateEstimateCommand(id, LineItemRequest.ToInputs(request.Items), request.Version),
            cancellationToken);

        return ToActionResult(result);
    }

    /// <summary>Deletes a Draft Estimate of the signed-in Provider with its Line items, for good (Story 4.4).</summary>
    /// <remarks>Send the <c>version</c> last read as a query parameter; a missing or non-numeric one is <c>400 validation.failed</c> without field errors. The answer is <c>204</c>; the Estimate and its Line items are deleted in one save, the Job has no Estimate any more and can get a new one, and the Estimate number is never used again. A <c>version</c> older than the Estimate's is <c>409 resource.changed_elsewhere</c>, answered before the status; an Estimate that is not a Draft is <c>400 validation.failed</c> with <c>estimate.not_draft</c> on <c>id</c>, then a Draft whose Job has an Invoice is <c>estimate.invoiced</c> on <c>id</c>; nothing is deleted. A save that lost a race with another change returns <c>409 resource.changed_elsewhere</c>, unless the Estimate is gone by then (<c>204</c>); a repeated DELETE after success is <c>404</c>. An Estimate that does not exist, was already deleted, or belongs to another Provider returns the same <c>404 resource.not_found</c>.</remarks>
    [HttpDelete("api/estimates/{id:guid}", Name = "DeleteEstimate")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<IActionResult> DeleteAsync(Guid id, [FromQuery, BindRequired] int version, CancellationToken cancellationToken)
    {
        Response.Headers.CacheControl = "no-store";

        var result = await deleteEstimateHandler.HandleAsync(new DeleteEstimateCommand(id, version), cancellationToken);

        return ToActionResult(result);
    }

    /// <summary>Gives a Draft Estimate of the signed-in Provider its link for the Customer (Story 4.6).</summary>
    /// <remarks>No body and no <c>version</c>: the link always shows the latest version of the Estimate. The answer is <c>200</c> with the Estimate, the same body as <c>GET</c>, with <c>link</c> (<c>{Client:BaseUrl}/e/{token}</c>, a random 22-character token) and <c>linkExpiresAt</c> (7 × 24 hours after the Generate link that made or renewed it, or after a revise). The first Generate makes the token; while the link works a repeated Generate changes nothing and returns the same link and time; once it has expired, or after the Job was moved back to Active, the same token works for a new 7 days. The number, the status, the Line items and the <c>version</c> never change, and nothing is sent to the Customer. An Estimate that is not a Draft (Approved, Not approved, Canceled) is <c>400 validation.failed</c> with <c>estimate.not_draft</c> on <c>id</c>, and nothing is stored. Two Generates at the same moment keep one token and both answer it; a save that lost to another change, with no working link after it, is <c>409 resource.changed_elsewhere</c>, so the client reads again. An Estimate that does not exist or belongs to another Provider returns the same <c>404 resource.not_found</c>.</remarks>
    [HttpPost("api/estimates/{id:guid}/link", Name = "GenerateEstimateLink")]
    [ProducesResponseType<EstimateResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<EstimateResponse>> GenerateLinkAsync(Guid id, CancellationToken cancellationToken)
    {
        Response.Headers.CacheControl = "no-store";

        var result = await generateEstimateLinkHandler.HandleAsync(new GenerateEstimateLinkCommand(id), cancellationToken);

        return ToActionResult(result);
    }

    /// <summary>Revises a Not approved Estimate of the signed-in Provider: replaces its Line items and makes it a Draft with a working link again (Story 4.11).</summary>
    /// <remarks>Send the full list of <c>items</c> and the <c>version</c> last read. The Customer did not approve the Estimate; the Provider changes it and sends it again. The answer is <c>200</c> with the Estimate read back (the same body as the read): <c>status</c> <c>Draft</c>, the items in the order sent with new ids, the tax name and rate copied from the Provider's current Tax settings (null with no Taxable item), <c>subtotal</c>, <c>tax</c> and <c>total</c> worked out as for a new Estimate, <c>notApprovedOn</c> and <c>customerComment</c> null, the same <c>link</c> working again with <c>linkExpiresAt</c> 7 × 24 hours from now (even when the old link still worked), and <c>version</c> raised by 1, so the Customer's open page reloads; the number, <c>createdOn</c> and the Job do not change. The same items as stored are allowed and send the same price again. The checks run in this order: a missing or another Provider's Estimate is <c>404 resource.not_found</c>; a <c>version</c> that is not the Estimate's is <c>409 resource.changed_elsewhere</c>; an Estimate that is not Not approved (a Draft, Approved or Canceled) is <c>400 validation.failed</c> with <c>estimate.not_revisable</c> on <c>id</c> (the Estimate's state: the client reads it again); an Estimate whose Job has an Invoice is <c>400 validation.failed</c> with <c>estimate.invoiced</c> on <c>id</c>; no Line item is <c>estimate.items_required</c> on <c>items</c>; more than 20 is <c>estimate.too_many_items</c> on <c>items</c>, without item field errors; then every bad Line item field is reported at once on <c>items[i].field</c> (the rules of a new Estimate); last, when every item field is valid, a Taxable Line item while the Provider's tax rate is 0 is <c>estimate.tax_rate_required</c> on <c>items</c>. Nothing is saved on an error. A body without <c>version</c>, or with it as text, is <c>400 validation.failed</c> without field errors. A save that lost a race with another change of the Estimate is <c>409 resource.changed_elsewhere</c> and is not repeated. Nothing is sent to the Customer.</remarks>
    [HttpPost("api/estimates/{id:guid}/revise", Name = "ReviseEstimate")]
    [RequestSizeLimit(CreateRequestSizeLimit)]
    [ProducesResponseType<EstimateResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<EstimateResponse>> ReviseAsync(Guid id, ReviseEstimateRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        Response.Headers.CacheControl = "no-store";

        var result = await reviseEstimateHandler.HandleAsync(
            new ReviseEstimateCommand(id, LineItemRequest.ToInputs(request.Items), request.Version),
            cancellationToken);

        return ToActionResult(result);
    }

    private ActionResult<EstimateResponse> ToActionResult(CreateEstimateResult result) =>
        result.Status switch
        {
            CreateEstimateStatus.Created => CreatedEstimate(EstimateResponse.From(result.Estimate!)),
            // The validator already uses the field names the client sent (items, items[0].name, jobId, ...).
            CreateEstimateStatus.Invalid => ValidationFailed(result.Errors),
            CreateEstimateStatus.NotFound => ApiProblems.ToResult(ApiProblems.NotFound()),
            CreateEstimateStatus.AlreadyExists => ApiProblems.ToResult(ApiProblems.EstimateAlreadyExists()),
            CreateEstimateStatus.ChangedElsewhere => ApiProblems.ToResult(ApiProblems.Conflict()),
            _ => throw new InvalidOperationException($"Unknown {nameof(CreateEstimateStatus)}: {result.Status}."),
        };

    private static ActionResult<EstimateResponse> ToActionResult(UpdateEstimateResult result) =>
        result.Status switch
        {
            UpdateEstimateStatus.Changed => EstimateResponse.From(result.Estimate!),
            // The validator already uses the field names the client sent (items, items[0].name); a refused state names id.
            UpdateEstimateStatus.Invalid => ValidationFailed(result.Errors),
            UpdateEstimateStatus.NotFound => ApiProblems.ToResult(ApiProblems.NotFound()),
            UpdateEstimateStatus.ChangedElsewhere => ApiProblems.ToResult(ApiProblems.Conflict()),
            _ => throw new InvalidOperationException($"Unknown {nameof(UpdateEstimateStatus)}: {result.Status}."),
        };

    private static ActionResult<EstimateResponse> ToActionResult(ReviseEstimateResult result) =>
        result.Status switch
        {
            ReviseEstimateStatus.Changed => EstimateResponse.From(result.Estimate!),
            // The validator already uses the field names the client sent (items, items[0].name); a refused state names id.
            ReviseEstimateStatus.Invalid => ValidationFailed(result.Errors),
            ReviseEstimateStatus.NotFound => ApiProblems.ToResult(ApiProblems.NotFound()),
            ReviseEstimateStatus.ChangedElsewhere => ApiProblems.ToResult(ApiProblems.Conflict()),
            _ => throw new InvalidOperationException($"Unknown {nameof(ReviseEstimateStatus)}: {result.Status}."),
        };

    private static ActionResult<EstimateResponse> ToActionResult(GenerateEstimateLinkResult result) =>
        result.Status switch
        {
            GenerateEstimateLinkStatus.Generated => EstimateResponse.From(result.Estimate!),
            // A refused state names id, the route parameter.
            GenerateEstimateLinkStatus.Invalid => ValidationFailed(result.Errors),
            GenerateEstimateLinkStatus.NotFound => ApiProblems.ToResult(ApiProblems.NotFound()),
            GenerateEstimateLinkStatus.ChangedElsewhere => ApiProblems.ToResult(ApiProblems.Conflict()),
            _ => throw new InvalidOperationException($"Unknown {nameof(GenerateEstimateLinkStatus)}: {result.Status}."),
        };

    private IActionResult ToActionResult(DeleteEstimateResult result) =>
        result.Status switch
        {
            DeleteEstimateStatus.Deleted => NoContent(),
            // A refused delete names id, the route parameter.
            DeleteEstimateStatus.Invalid => ValidationFailed(result.Errors),
            DeleteEstimateStatus.NotFound => ApiProblems.ToResult(ApiProblems.NotFound()),
            DeleteEstimateStatus.ChangedElsewhere => ApiProblems.ToResult(ApiProblems.Conflict()),
            _ => throw new InvalidOperationException($"Unknown {nameof(DeleteEstimateStatus)}: {result.Status}."),
        };

    private static ObjectResult ValidationFailed(IReadOnlyList<EstimateError> errors) =>
        ApiProblems.ToResult(ApiProblems.ValidationFailed([.. errors.Select(error => new ApiFieldError(error.Field, error.Code))]));

    private CreatedAtRouteResult CreatedEstimate(EstimateResponse estimate) => CreatedAtRoute(GetEstimateRoute, new { id = estimate.Id }, estimate);
}