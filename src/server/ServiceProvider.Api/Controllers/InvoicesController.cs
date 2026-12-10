using Microsoft.AspNetCore.Mvc;

using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Invoices.GenerateInvoiceLink;
using ServiceProvider.Application.Invoices.GetInvoice;

namespace ServiceProvider.Api.Controllers;

/// <summary>
/// Invoices of the signed-in Provider's Jobs (Story 5.1, Design Note 5.1-T1). An Invoice is made only by the Customer's approval
/// of the Estimate (<c>POST /api/public/estimates/{token}/approve</c>); the owner is always the signed-in Provider, from the access token.
/// </summary>
[ApiController]
public sealed class InvoicesController(
    GetInvoiceQueryHandler getInvoiceHandler,
    GenerateInvoiceLinkCommandHandler generateInvoiceLinkHandler) : ControllerBase
{
    /// <summary>Returns one Invoice with its Line items; only the signed-in Provider's own Invoices (Story 5.1).</summary>
    /// <remarks>The stored copy of the approved Estimate: the number, the status, the day it was made in the Provider's time zone, the Job, the Customer's name and phone, the address, the Line items in the order entered, the tax name and rate, the subtotal, tax and total, and the version. "Due on receipt" is screen text. Another Provider's Invoice returns the same <c>404 resource.not_found</c> as an id that does not exist. An id that is not a GUID matches no route (empty <c>404</c>).</remarks>
    [HttpGet("api/invoices/{id:guid}", Name = "GetInvoice")]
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
}