using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;

using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Invoices.CreateInvoice;
using ServiceProvider.Application.Invoices.CreateInvoiceFromEstimate;
using ServiceProvider.Application.Invoices.DeleteInvoice;
using ServiceProvider.Application.Invoices.GenerateInvoiceLink;
using ServiceProvider.Application.Invoices.GetInvoice;
using ServiceProvider.Application.Invoices.ListInvoices;
using ServiceProvider.Application.Invoices.PayInvoiceInCash;
using ServiceProvider.Application.Invoices.ReviseInvoice;
using ServiceProvider.Application.Invoices.UpdateInvoice;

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
    PayInvoiceInCashCommandHandler payInvoiceInCashHandler,
    UpdateInvoiceCommandHandler updateInvoiceHandler,
    ReviseInvoiceCommandHandler reviseInvoiceHandler,
    DeleteInvoiceCommandHandler deleteInvoiceHandler,
    CreateInvoiceFromEstimateCommandHandler createInvoiceFromEstimateHandler) : ControllerBase
{
    private const string GetInvoiceRoute = "GetInvoice";

    // The same limit as the Estimate create: a valid body is at most about 14 KB (20 items), and 64 KB leaves room for whitespace;
    // a body over it is refused (400 validation.failed without field errors) before it is read.
    private const long CreateRequestSizeLimit = 64 * 1024;

    // The remarks stay on one line on purpose: a line break in them reaches openapi.json as \r\n on Windows
    // and \n on Linux, so the committed file would never match the CI build.
    /// <summary>Makes the Pending Invoice of a Job of the signed-in Provider directly from its Line items, with no Estimate (Story 5.2).</summary>
    /// <remarks>The answer is <c>201</c> with the Invoice read back (the body of <c>GET /api/invoices/{id}</c>: <c>status</c> <c>Pending</c>, <c>version</c> 0, the next Invoice number of the Provider such as <c>I-0001</c>, <c>createdOn</c> today in the Provider's time zone, the current details of the Job and the Customer (nothing is copied while the Invoice is open), the items in the order sent, and the stored money: <c>subtotal</c>, <c>taxName</c>, <c>taxRate</c> and <c>tax</c> (the Provider's Tax settings copied at this moment, the tax rounded half-up to the cent and counted on the Taxable items only) and <c>total</c> = subtotal plus tax; with no Taxable item <c>taxName</c>, <c>taxRate</c> and <c>tax</c> are null) and its address in <c>Location</c>. A Job has at most one Invoice, and none when it has an Estimate. The checks run in this order, all <c>400 validation.failed</c> unless noted (<c>404</c> and <c>409</c> as shown): a missing or another Provider's Job is <c>404 resource.not_found</c>; a Canceled Job is <c>job.locked</c> on <c>jobId</c>; a Completed Job is <c>job.completed_locked</c> on <c>jobId</c>; a Job that has an Estimate of any status is <c>invoice.estimate_exists</c> on <c>jobId</c>; a Job that already has an Invoice, or a second tap on the same Job, is <c>409 invoice.already_exists</c>; no Line item is <c>estimate.items_required</c> on <c>items</c>; more than 20 is <c>estimate.too_many_items</c> on <c>items</c>, without item field errors; then every bad Line item field is reported at once on <c>items[i].field</c> (the <c>estimate.item_*</c> codes of an Estimate's items, which an Invoice keeps); last, a Taxable Line item while the Provider's tax rate is 0 is <c>estimate.tax_rate_required</c> on <c>items</c>. Nothing is saved and no number is used on an error. A save that lost, because the Provider or the Job changed after it was read (or another save made a number at the same moment), is told by reading the Job again, in this order: gone is <c>404 resource.not_found</c>; Canceled is <c>400 validation.failed</c> with <c>job.locked</c> on <c>jobId</c>; Completed is <c>job.completed_locked</c> on <c>jobId</c>; an Estimate that won is <c>invoice.estimate_exists</c>; an Invoice that won is <c>409 invoice.already_exists</c>; otherwise <c>409 resource.changed_elsewhere</c> (for example a Visit or the description edited on another device at the same moment); it is not repeated. The save checks the Job's <c>version</c> but does not raise it, so making an Invoice does not change the Job's <c>version</c>.</remarks>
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

        return ToCreatedResult(result);
    }

    /// <summary>Makes the Pending Invoice of a Job of the signed-in Provider again from its approved Estimate, after the Invoice was deleted (Story 5.8).</summary>
    /// <remarks>No body. The answer is <c>201</c> with the Invoice read back (the body of <c>GET /api/invoices/{id}</c>) and its address in <c>Location</c>: <c>status</c> <c>Pending</c>, <c>version</c> 0, the Provider's next Invoice number (a deleted Invoice's number is never used again, so for example <c>I-0002</c>), <c>createdOn</c> today in the Provider's time zone, and the approved Estimate's items, tax name and rate, subtotal, tax and total copied (not the current Tax settings), with the current details of the Job and the Customer. The Estimate stays Approved and locked. The checks run in this order, all <c>400 validation.failed</c> on <c>jobId</c> unless noted: a missing or another Provider's Job is <c>404 resource.not_found</c>; a Canceled Job is <c>job.locked</c>; a Completed Job is <c>job.completed_locked</c>; a Job that already has an Invoice, or a second tap on the same Job, is <c>409 invoice.already_exists</c>; a Job with no Estimate, or whose Estimate is Pending, Rejected or Canceled, is <c>invoice.estimate_not_approved</c>. Nothing is saved and no number is used on an error. A save that lost, because the Provider or the Job changed after it was read (or another save made an Invoice for the Job at the same moment), is told by reading the Job again with the same checks; otherwise <c>409 resource.changed_elsewhere</c>; it is not repeated. The save checks the Job's <c>version</c> but does not raise it.</remarks>
    [HttpPost("api/jobs/{jobId:guid}/invoices/from-estimate", Name = "CreateInvoiceFromEstimate")]
    [ProducesResponseType<InvoiceResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<InvoiceResponse>> PostFromEstimateAsync(Guid jobId, CancellationToken cancellationToken)
    {
        Response.Headers.CacheControl = "no-store";

        var result = await createInvoiceFromEstimateHandler.HandleAsync(new CreateInvoiceFromEstimateCommand(jobId), cancellationToken);

        return ToCreatedResult(result);
    }

    /// <summary>Returns every Invoice of the signed-in Provider, of every status, for the Invoices tab (Story 5.5).</summary>
    /// <remarks>No paging and no search: <c>items</c> holds every Invoice, by the day made, newest first; Invoices of the same day by number, highest first. Each row has the number, status (<c>Pending</c>, <c>Rejected</c>, <c>Paid</c> or <c>Canceled</c>), day made, stored total (tax included), the Job id, and the Job title, Customer name and address to show (<c>address</c> is null when none): the current ones for a <c>Pending</c> or <c>Rejected</c> Invoice, the ones kept at the payment or the cancel for a <c>Paid</c> or <c>Canceled</c> one; no Line items. A Provider with no Invoices gets an empty <c>items</c>.</remarks>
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
    /// <remarks>The stored Invoice: the number, the status, the day it was made in the Provider's time zone, the Job, the Customer's name and phone, the address, the Line items in the order entered, the tax name and rate, the subtotal, tax and total, and the version. The Job's description and address and the Customer's name and phone are the current ones while the Invoice is <c>Pending</c> or <c>Rejected</c>; a <c>Paid</c> or <c>Canceled</c> one shows the ones kept at the payment or the cancel, and Move to Active brings back the current ones. "Due on receipt" is screen text. Another Provider's Invoice returns the same <c>404 resource.not_found</c> as an id that does not exist. An id that is not a GUID matches no route (empty <c>404</c>).</remarks>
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

    /// <summary>Replaces the Line items of a Pending Invoice of the signed-in Provider and works out the tax and totals again (Story 5.7).</summary>
    /// <remarks>Send the full list of <c>items</c> and the <c>version</c> last read. The answer is <c>200</c> with the Invoice read back (the same body as the read): the items in the order sent with new ids, the tax name and rate copied from the Provider's current Tax settings (null with no Taxable item), <c>subtotal</c>, <c>tax</c> and <c>total</c> worked out as for a new Invoice, and <c>version</c> raised by 1; the number, <c>createdOn</c>, the Job, <c>status</c> and the link do not change, so the Customer's link shows the new version. The checks run in this order: a missing or another Provider's Invoice is <c>404 resource.not_found</c>; a <c>version</c> that is not the Invoice's is <c>409 resource.changed_elsewhere</c>; an Invoice that is not Pending (Rejected, Paid or Canceled) is <c>400 validation.failed</c> with <c>invoice.not_pending</c> on <c>id</c> (the Invoice's state: the client reads it again); no Line item is <c>estimate.items_required</c> on <c>items</c>; more than 20 is <c>estimate.too_many_items</c> on <c>items</c>, without item field errors; then every bad Line item field is reported at once on <c>items[i].field</c> (the rules of a new Invoice); last, when every item field is valid, a Taxable Line item while the Provider's tax rate is 0 is <c>estimate.tax_rate_required</c> on <c>items</c>. Nothing is saved on an error and the old items stay. A body without <c>version</c>, or with it as text, is <c>400 validation.failed</c> without field errors. A save that lost a race with another change of the Invoice (another edit, Cancel job, a delete) is <c>409 resource.changed_elsewhere</c> and is not repeated; an Invoice deleted right after the save is <c>404 resource.not_found</c>.</remarks>
    [HttpPut("api/invoices/{id:guid}", Name = "UpdateInvoice")]
    [RequestSizeLimit(CreateRequestSizeLimit)]
    [ProducesResponseType<InvoiceResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<InvoiceResponse>> PutAsync(Guid id, UpdateInvoiceRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        Response.Headers.CacheControl = "no-store";

        var result = await updateInvoiceHandler.HandleAsync(
            new UpdateInvoiceCommand(id, LineItemRequest.ToInputs(request.Items), request.Version),
            cancellationToken);

        return result.Status switch
        {
            UpdateInvoiceStatus.Changed => InvoiceResponse.From(result.Invoice!),
            // The handler already uses the field names the client sent (items, items[0].name, id).
            UpdateInvoiceStatus.Invalid => ValidationFailed(result.Errors),
            UpdateInvoiceStatus.NotFound => ApiProblems.ToResult(ApiProblems.NotFound()),
            UpdateInvoiceStatus.ChangedElsewhere => ApiProblems.ToResult(ApiProblems.Conflict()),
            _ => throw new InvalidOperationException($"Unknown {nameof(UpdateInvoiceStatus)}: {result.Status}."),
        };
    }

    /// <summary>Revises a Rejected Invoice of the signed-in Provider: replaces its Line items and makes it Pending with a working link again (Story 5.11).</summary>
    /// <remarks>Send the full list of <c>items</c> and the <c>version</c> last read. The answer is <c>200</c> with the Invoice read back (the same body as the read): <c>status</c> <c>Pending</c>, the items in the order sent with new ids, the tax name and rate copied from the Provider's current Tax settings (null with no Taxable item), <c>subtotal</c>, <c>tax</c> and <c>total</c> worked out as for an edit, <c>version</c> raised by 1, <c>rejectedOn</c> and <c>customerComment</c> null (the comment stays stored until the next rejection); the number, <c>createdOn</c>, the Job and the link token do not change, and <c>linkExpiresAt</c> is 7 × 24 hours from now, even if the old link had expired, so the same link works again. The checks run in this order: a missing or another Provider's Invoice is <c>404 resource.not_found</c>; a <c>version</c> that is not the Invoice's is <c>409 resource.changed_elsewhere</c>; an Invoice that is not Rejected (Pending, Paid or Canceled) is <c>400 validation.failed</c> with <c>invoice.not_revisable</c> on <c>id</c>; then the item and tax checks of an edit (<c>PUT /api/invoices/{id}</c>): <c>estimate.items_required</c> or <c>estimate.too_many_items</c> on <c>items</c>, every bad Line item field on <c>items[i].field</c>, and last <c>estimate.tax_rate_required</c> on <c>items</c>. The same items as before are allowed. Nothing is saved on an error. A save that lost a race with another change of the Invoice is <c>409 resource.changed_elsewhere</c> and is not repeated; an Invoice deleted right after the save is <c>404 resource.not_found</c>. A body without <c>version</c>, or with it as text, is <c>400 validation.failed</c> without field errors.</remarks>
    [HttpPost("api/invoices/{id:guid}/revise", Name = "ReviseInvoice")]
    [RequestSizeLimit(CreateRequestSizeLimit)]
    [ProducesResponseType<InvoiceResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<InvoiceResponse>> ReviseAsync(Guid id, ReviseInvoiceRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        Response.Headers.CacheControl = "no-store";

        var result = await reviseInvoiceHandler.HandleAsync(
            new ReviseInvoiceCommand(id, LineItemRequest.ToInputs(request.Items), request.Version),
            cancellationToken);

        return result.Status switch
        {
            ReviseInvoiceStatus.Changed => InvoiceResponse.From(result.Invoice!),
            // The handler already uses the field names the client sent (items, items[0].name, id).
            ReviseInvoiceStatus.Invalid => ValidationFailed(result.Errors),
            ReviseInvoiceStatus.NotFound => ApiProblems.ToResult(ApiProblems.NotFound()),
            ReviseInvoiceStatus.ChangedElsewhere => ApiProblems.ToResult(ApiProblems.Conflict()),
            _ => throw new InvalidOperationException($"Unknown {nameof(ReviseInvoiceStatus)}: {result.Status}."),
        };
    }

    /// <summary>Deletes a Pending Invoice of the signed-in Provider with its Line items, for good (Story 5.8).</summary>
    /// <remarks>Send the <c>version</c> last read as a query parameter; a missing or non-numeric one is <c>400 validation.failed</c> without field errors. The answer is <c>204</c>; the Invoice and its Line items are deleted in one save, the Job reads <c>invoice: null</c> and its Estimate, if any, is no longer refused with <c>estimate.invoiced</c>, and the Invoice number is never used again (for example the next one is <c>I-0002</c>). A <c>version</c> that is not the Invoice's is <c>409 resource.changed_elsewhere</c>, answered before the status; an Invoice that is not Pending (Rejected, Paid or Canceled) is <c>400 validation.failed</c> with <c>invoice.not_pending</c> on <c>id</c>; nothing is deleted. A save that lost a race with another change returns <c>409 resource.changed_elsewhere</c>, unless the Invoice is gone by then (<c>204</c>); a repeated DELETE after success is <c>404</c>. An Invoice that does not exist, was already deleted, or belongs to another Provider returns the same <c>404 resource.not_found</c>. Its link then finds no Invoice.</remarks>
    [HttpDelete("api/invoices/{id:guid}", Name = "DeleteInvoice")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<IActionResult> DeleteAsync(Guid id, [FromQuery, BindRequired] int version, CancellationToken cancellationToken)
    {
        Response.Headers.CacheControl = "no-store";

        var result = await deleteInvoiceHandler.HandleAsync(new DeleteInvoiceCommand(id, version), cancellationToken);

        return result.Status switch
        {
            DeleteInvoiceStatus.Deleted => NoContent(),
            // A refused delete names id, the route parameter.
            DeleteInvoiceStatus.Invalid => ApiProblems.ToResult(
                ApiProblems.ValidationFailed([.. result.Errors.Select(error => new ApiFieldError(error.Field, error.Code))])),
            DeleteInvoiceStatus.NotFound => ApiProblems.ToResult(ApiProblems.NotFound()),
            DeleteInvoiceStatus.ChangedElsewhere => ApiProblems.ToResult(ApiProblems.Conflict()),
            _ => throw new InvalidOperationException($"Unknown {nameof(DeleteInvoiceStatus)}: {result.Status}."),
        };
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

    // The answer of both creates (direct and Add again): 201 with the Invoice and its address, or the refusal. The handlers already
    // use the field names the client sent (jobId, and for the direct create items and items[0].name).
    private ActionResult<InvoiceResponse> ToCreatedResult(CreateInvoiceResult result) =>
        result.Status switch
        {
            CreateInvoiceStatus.Created => CreatedAtRoute(GetInvoiceRoute, new { id = result.Invoice!.Id }, InvoiceResponse.From(result.Invoice)),
            CreateInvoiceStatus.Invalid => ValidationFailed(result.Errors),
            CreateInvoiceStatus.NotFound => ApiProblems.ToResult(ApiProblems.NotFound()),
            CreateInvoiceStatus.AlreadyExists => ApiProblems.ToResult(ApiProblems.InvoiceAlreadyExists()),
            CreateInvoiceStatus.ChangedElsewhere => ApiProblems.ToResult(ApiProblems.Conflict()),
            _ => throw new InvalidOperationException($"Unknown {nameof(CreateInvoiceStatus)}: {result.Status}."),
        };

    private static ObjectResult ValidationFailed(IReadOnlyList<EstimateError> errors) =>
        ApiProblems.ToResult(ApiProblems.ValidationFailed([.. errors.Select(error => new ApiFieldError(error.Field, error.Code))]));
}