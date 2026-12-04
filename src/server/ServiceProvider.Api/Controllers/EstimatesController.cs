using Microsoft.AspNetCore.Mvc;

using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Estimates.CreateEstimate;
using ServiceProvider.Application.Estimates.GetEstimate;

namespace ServiceProvider.Api.Controllers;

/// <summary>
/// Estimates of the signed-in Provider's Jobs (Story 4.1, Design Note 4.1-T1). The owner is always the signed-in Provider,
/// from the access token: no route or body names a Provider.
/// </summary>
[ApiController]
public sealed class EstimatesController(
    CreateEstimateCommandHandler createEstimateHandler,
    GetEstimateQueryHandler getEstimateHandler) : ControllerBase
{
    private const string GetEstimateRoute = "GetEstimate";

    // A valid body is at most about 14 KB: 20 items × (a 100-character name sent fully as \uXXXX escapes, 600 bytes, plus about
    // 100 bytes of keys and other values). 64 KB leaves room for whitespace and a later field; a body over it is refused
    // (400 validation.failed without field errors) before it is read.
    private const long CreateRequestSizeLimit = 64 * 1024;

    // The remarks stay on one line on purpose: a line break in them reaches openapi.json as \r\n on Windows
    // and \n on Linux, so the committed file would never match the CI build.
    /// <summary>Makes the Draft Estimate of a Job of the signed-in Provider from its Line items (Story 4.1).</summary>
    /// <remarks>The answer is <c>201</c> with the Estimate (<c>status</c> <c>Draft</c>, <c>version</c> 0, the next number of the Provider such as <c>E-0001</c>, <c>createdOn</c> today in the Provider's time zone, the Customer's name and first phone and the Job's address copied, the items in the order sent, the <c>company</c> block read live from the profile, and the stored money: <c>subtotal</c> (the sum of unit price times quantity), <c>taxName</c>, <c>taxRate</c> and <c>tax</c> (the Provider's Tax settings copied at this moment, the tax rounded half-up to the cent and counted on the Taxable items only) and <c>total</c> = subtotal plus tax; with no Taxable item <c>taxName</c>, <c>taxRate</c> and <c>tax</c> are null and <c>total</c> equals <c>subtotal</c>) and its address in <c>Location</c>. A Job has at most one Estimate. The checks run in this order: a missing or another Provider's Job is <c>404 resource.not_found</c>; a Canceled Job is <c>400 validation.failed</c> with <c>job.locked</c> on <c>jobId</c>; a Completed Job is <c>job.completed_locked</c> on <c>jobId</c>; a Job that already has an Estimate, or a second tap on the same Job, is <c>409 estimate.already_exists</c>; a Job that has an Invoice (from Epic 5; no Job has an Invoice yet) is <c>400 validation.failed</c> with <c>job.invoiced</c> on <c>jobId</c>, and nothing is saved and no number is used; no Line item is <c>estimate.items_required</c> on <c>items</c>; more than 20 is <c>estimate.too_many_items</c> on <c>items</c>, without item field errors; then every bad Line item field is reported at once on <c>items[i].field</c> (<c>estimate.item_*</c> codes: quantity 1 to 999, unit price 0 to 999999.99 with at most 2 decimals, name trimmed on one line up to 100 characters), and nothing is saved; last, when every item field is valid, a Taxable Line item while the Provider's tax rate is 0 (not set up, or 0%) is <c>estimate.tax_rate_required</c> on <c>items</c> ("Set up your tax rate in Settings."), and nothing is saved and no number is used; with no Taxable item and a rate of 0 the Estimate is saved. A save that lost to another change of the Provider (a profile edit, or another Estimate made at the same moment) is <c>409 resource.changed_elsewhere</c> and is not repeated, so the client reads again; a double tap is still <c>estimate.already_exists</c>; the number is not used by a save that failed. Making an Estimate does not change the Job's <c>version</c>.</remarks>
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
            new CreateEstimateCommand(jobId, ToItems(request.Items)),
            cancellationToken);

        return ToActionResult(result);
    }

    /// <summary>Returns one Estimate with its Line items and the company block; only the signed-in Provider's own Estimates (Story 4.1).</summary>
    /// <remarks>The same body as the create answer, with the Job's description and the company block (logo link, business name, phones, address) read live. Another Provider's Estimate returns the same <c>404 resource.not_found</c> as an id that does not exist: the response never confirms that an id exists. An id that is not a GUID matches no route (empty <c>404</c>).</remarks>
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

    // A null item stays null, so its errors keep its index.
    private static List<EstimateItemInput?>? ToItems(IReadOnlyList<CreateEstimateItemRequest?>? items) =>
        items?.Select(item => item is null
            ? null
            : new EstimateItemInput(item.Name, item.UnitPrice, item.Type, item.Taxable, item.Quantity)).ToList();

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

    private static ObjectResult ValidationFailed(IReadOnlyList<EstimateError> errors) =>
        ApiProblems.ToResult(ApiProblems.ValidationFailed([.. errors.Select(error => new ApiFieldError(error.Field, error.Code))]));

    private CreatedAtRouteResult CreatedEstimate(EstimateResponse estimate) => CreatedAtRoute(GetEstimateRoute, new { id = estimate.Id }, estimate);
}