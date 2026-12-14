using Microsoft.AspNetCore.Mvc;

using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Invoices.CreateInvoice;
using ServiceProvider.Application.Invoices.GenerateInvoiceLink;
using ServiceProvider.Application.Invoices.GetInvoice;
using ServiceProvider.Application.Invoices.PayInvoiceInCash;
using ServiceProvider.Application.Invoices.ListInvoices;

namespace ServiceProvider.Api.Controllers;

/// <summary>
/// Invoices of the signed-in Provider's Jobs (Story 5.1, Design Note 5.1-T1). An Invoice is made by the Customer's approval of the
/// Estimate (<c>POST /api/public/estimates/{token}/approve</c>) or, with no Estimate, by the Provider (Story 5.2, Design Note 5.2-T1);
/// the owner is always the signed-in Provider, from the access token.
/// </summary>
[ApiController]
public sealed class InvoicesController(
    GetInvoiceQueryHandler getInvoiceHandler,
    ListInvoicesQueryHandler listInvoicesHandler,
    CreateInvoiceCommandHandler createInvoiceHandler,
    GenerateInvoiceLinkCommandHandler generateInvoiceLinkHandler,
    PayInvoiceInCashCommandHandler payInvoiceInCashHandler) : ControllerBase
{
    private const string GetInvoiceRoute = "GetInvoice";

    // The same limit as the Estimate create: a valid body is at most about 14 KB (20 items), and 64 KB leaves room for whitespace;
    // a body over it is refused (400 validation.failed without field errors) before it is read.
    private const long CreateRequestSizeLimit = 64 * 1024;

    // The remarks stay on one line on purpose: a line break in them reaches openapi.json as \r\n on Windows
    // and \n on Linux, so the committed file would never match the CI build.
    /// <summary>Makes the Pending Invoice of a Job of the signed-in Provider directly from its Line items, with no Estimate (Story 5.2).</summary>
    /// <remarks>The answer is <c>201</c> with the Invoice read back (the body of <c>GET /api/invoices/{id}</c>: <c>status</c> <c>Pending</c>, <c>version</c> 0, the next Invoice number of the Provider such as <c>I-0001</c>, <c>createdOn</c> today in the Provider's time zone, the Customer's name and first phone and the Job's address copied, the items in the order sent, and the stored money: <c>subtotal</c>, <c>taxName</c>, <c>taxRate</c> and <c>tax</c> (the Provider's Tax settings copied at this moment, the tax rounded half-up to the cent and counted on the Taxable items only) and <c>total</c> = subtotal plus tax; with no Taxable item <c>taxName</c>, <c>taxRate</c> and <c>tax</c> are null) and its address in <c>Location</c>. A Job has at most one Invoice, and none when it has an Estimate. The checks run in this order, all <c>400 validation.failed</c> unless noted (<c>404</c> and <c>409</c> as shown): a missing or another Provider's Job is <c>404 resource.not_found</c>; a Canceled Job is <c>job.locked</c> on <c>jobId</c>; a Completed Job is <c>job.completed_locked</c> on <c>jobId</c>; a Job that has an Estimate of any status is <c>invoice.estimate_exists</c> on <c>jobId</c>; a Job that already has an Invoice, or a second tap on the same Job, is <c>409 invoice.already_exists</c>; no Line item is <c>estimate.items_required</c> on <c>items</c>; more than 20 is <c>estimate.too_many_items</c> on <c>items</c>, without item field errors; then every bad Line item field is reported at once on <c>items[i].field</c> (the <c>estimate.item_*</c> codes of an Estimate's items, which an Invoice keeps); last, a Taxable Line item while the Provider's tax rate is 0 is <c>estimate.tax_rate_required</c> on <c>items</c>. Nothing is saved and no number is used on an error. A save that lost, because the Provider or the Job changed after it was read (or another save made a number at the same moment), is told by reading the Job again, in this order: gone is <c>404 resource.not_found</c>; Canceled is <c>400 validation.failed</c> with <c>job.locked</c> on <c>jobId</c>; Completed is <c>job.completed_locked</c> on <c>jobId</c>; an Estimate that won is <c>invoice.estimate_exists</c>; an Invoice that won is <c>409 invoice.already_exists</c>; otherwise <c>409 resource.changed_elsewhere</c> (for example a Visit or the description edited on another device at the same moment); it is not repeated. The save checks the Job's <c>version</c> but does not raise it, so making an Invoice does not change the Job's <c>version</c>.</remarks>
    [HttpPost("api/jobs/{jobId:guid}/invoices", Name = "CreateInvoice")]
    [RequestSizeLimit(CreateRequestSizeLimit)]
    [ProducesResponseType<InvoiceResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<InvoiceResponse>> PostAsync(Guid jobId, CreateInvoiceRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        Response.Headers.CacheControl = "no-store";

        var result = await createInvoiceHandler.HandleAsync(
            new CreateInvoiceCommand(jobId, LineItemRequest.ToInputs(request.Items)),
            cancellationToken);

        return result.Status switch
        {
            CreateInvoiceStatus.Created => CreatedAtRoute(GetInvoiceRoute, new { id = result.Invoice!.Id }, InvoiceResponse.From(result.Invoice)),
            // The handler already uses the field names the client sent (items, items[0].name, jobId).
            CreateInvoiceStatus.Invalid => ValidationFailed(result.Errors),
            CreateInvoiceStatus.NotFound => ApiProblems.ToResult(ApiProblems.NotFound()),
            CreateInvoiceStatus.AlreadyExists => ApiProblems.ToResult(ApiProblems.InvoiceAlreadyExists()),
            CreateInvoiceStatus.ChangedElsewhere => ApiProblems.ToResult(ApiProblems.Conflict()),
            _ => throw new InvalidOperationException($"Unknown {nameof(CreateInvoiceStatus)}: {result.Status}."),
        };
    }

    /// <summary>Returns every Invoice of the signed-in Provider, of every status, for the Invoices tab (Story 5.5).</summary>
    /// <remarks>No paging and no search: <c>items</c> holds every Invoice, by the day made, newest first; Invoices of the same day by number, highest first. Each row has the number, status (<c>Pending</c>, <c>Rejected</c>, <c>Paid</c> or <c>Canceled</c>), day made, stored total (tax included), the Job id and its current description, and the Customer name and address copied on the Invoice (<c>address</c> is null when none); no Line items. A Provider with no Invoices gets an empty <c>items</c>.</remarks>
    [HttpGet("api/invoices", Name = "ListInvoices")]
    [ProducesResponseType<InvoiceListResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<InvoiceListResponse>> ListAsync(CancellationToken cancellationToken)
    {
        Response.Headers.CacheControl = "no-store";

        return InvoiceListResponse.From(await listInvoicesHandler.HandleAsync(new ListInvoicesQuery(), cancellationToken));
    }

    /// <summary>Returns one Invoice with its Line items; only the signed-in Provider's own Invoices (Story 5.1).</summary>
    /// <remarks>The stored copy of the approved Estimate: the number, the status, the day it was made in the Provider's time zone, the Job, the Customer's name and phone, the address, the Line items in the order entered, the tax name and rate, the subtotal, tax and total, and the version. "Due on receipt" is screen text. Another Provider's Invoice returns the same <c>404 resource.not_found</c> as an id that does not exist. An id that is not a GUID matches no route (empty <c>404</c>).</remarks>
    [HttpGet("api/invoices/{id:guid}", Name = GetInvoiceRoute)]
    [ProducesResponseType<InvoiceResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<InvoiceResponse>> GetAsync(Guid id, CancellationToken cancellationToken)
    {
        // Set for 404 too, so both answers look the same.
        Response.Headers.CacheControl = "no-store";

        var invoice = await getInvoiceHandler.HandleAsync(new GetInvoiceQuery(id), cancellationToken);

        return invoice is null
            ? ApiProblems.ToResult(ApiProblems.NotFound())
            : InvoiceResponse.From(invoice);
    }

    /// <summary>Gives a Pending Invoice of the signed-in Provider its link for the Customer (Story 5.3).</summary>
    /// <remarks>No body and no <c>version</c>: the link always shows the latest version of the Invoice. The answer is <c>200</c> with the Invoice, the same body as <c>GET</c>, with <c>link</c> (<c>{Client:BaseUrl}/i/{token}</c>, a random 22-character token) and <c>linkExpiresAt</c> (7 × 24 hours after the Generate link that made or renewed it). The first Generate makes the token; while the link works a repeated Generate changes nothing and returns the same link and time; once it has expired, or when it has no time, the same token works for a new 7 days. The number, the status, the Line items and the <c>version</c> never change, and nothing is sent to the Customer. An Invoice that is not Pending (Rejected, Paid, Canceled) is <c>400 validation.failed</c> with <c>invoice.not_pending</c> on <c>id</c>, and nothing is stored. Two Generates at the same moment keep one token and both answer it: a save that lost to another change answers <c>200</c> when the Invoice is then still Pending with a working link (a double tap), otherwise <c>409 resource.changed_elsewhere</c>, so the client reads again. An Invoice that does not exist or belongs to another Provider returns the same <c>404 resource.not_found</c>.</remarks>
    [HttpPost("api/invoices/{id:guid}/link", Name = "GenerateInvoiceLink")]
    [ProducesResponseType<InvoiceResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<InvoiceResponse>> GenerateLinkAsync(Guid id, CancellationToken cancellationToken)
    {
        Response.Headers.CacheControl = "no-store";

        var result = await generateInvoiceLinkHandler.HandleAsync(new GenerateInvoiceLinkCommand(id), cancellationToken);

        return ToActionResult(result);
    }

    // A valid body is a few bytes: { "version": n }. 16 KB, as the Customer's Pay, refuses anything larger before it is read.
    private const long PaidInCashRequestSizeLimit = 16 * 1024;

    /// <summary>Records a payment in cash or by check for a Pending Invoice of the signed-in Provider, and completes its Job (Story 5.9).</summary>
    /// <remarks>The body is <c>{ version }</c>, the <c>version</c> the Provider's screen read. The checks run in this order: an Invoice that does not exist or belongs to another Provider is <c>404 resource.not_found</c>; an Invoice that is not Pending (Rejected, Paid, Canceled) is <c>400 validation.failed</c> with <c>invoice.not_pending</c> on <c>id</c>, whatever the version; another <c>version</c> is <c>409 resource.changed_elsewhere</c>. It works with or without a link. The answer is <c>200</c> with the Invoice, the same body as <c>GET</c>: <c>status</c> <c>Paid</c>, <c>paymentMethod</c> <c>Cash</c>, <c>paidOn</c> today in the Provider's time zone, <c>version</c> raised by 1. The Job becomes Completed with the same <c>paidOn</c> in the same save; no event is saved and nothing is sent, because the Provider did it themselves. A Customer paying at the same moment: one save wins and the other is <c>409</c> (<c>resource.changed_elsewhere</c> here, <c>invoice.already_answered</c> on the Customer's side); a save that lost is not repeated. After it the Customer's page shows Paid.</remarks>
    [HttpPost("api/invoices/{id:guid}/paid-in-cash", Name = "PayInvoiceInCash")]
    [RequestSizeLimit(PaidInCashRequestSizeLimit)]
    [ProducesResponseType<InvoiceResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<InvoiceResponse>> PayInCashAsync(Guid id, PayInvoiceInCashRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        Response.Headers.CacheControl = "no-store";

        var result = await payInvoiceInCashHandler.HandleAsync(new PayInvoiceInCashCommand(id, request.Version), cancellationToken);

        return result.Status switch
        {
            PayInvoiceInCashStatus.Paid => InvoiceResponse.From(result.Invoice!),
            // A refused state names id, the route parameter.
            PayInvoiceInCashStatus.Invalid => ApiProblems.ToResult(
                ApiProblems.ValidationFailed([.. result.Errors.Select(error => new ApiFieldError(error.Field, error.Code))])),
            PayInvoiceInCashStatus.NotFound => ApiProblems.ToResult(ApiProblems.NotFound()),
            PayInvoiceInCashStatus.ChangedElsewhere => ApiProblems.ToResult(ApiProblems.Conflict()),
            _ => throw new InvalidOperationException($"Unknown {nameof(PayInvoiceInCashStatus)}: {result.Status}."),
        };
    }

    private static ActionResult<InvoiceResponse> ToActionResult(GenerateInvoiceLinkResult result) =>
        result.Status switch
        {
            GenerateInvoiceLinkStatus.Generated => InvoiceResponse.From(result.Invoice!),
            // A refused state names id, the route parameter.
            GenerateInvoiceLinkStatus.Invalid => ApiProblems.ToResult(
                ApiProblems.ValidationFailed([.. result.Errors.Select(error => new ApiFieldError(error.Field, error.Code))])),
            GenerateInvoiceLinkStatus.NotFound => ApiProblems.ToResult(ApiProblems.NotFound()),
            GenerateInvoiceLinkStatus.ChangedElsewhere => ApiProblems.ToResult(ApiProblems.Conflict()),
            _ => throw new InvalidOperationException($"Unknown {nameof(GenerateInvoiceLinkStatus)}: {result.Status}."),
        };

    private static ObjectResult ValidationFailed(IReadOnlyList<EstimateError> errors) =>
        ApiProblems.ToResult(ApiProblems.ValidationFailed([.. errors.Select(error => new ApiFieldError(error.Field, error.Code))]));
}