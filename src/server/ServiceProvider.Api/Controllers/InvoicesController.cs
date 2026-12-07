using Microsoft.AspNetCore.Mvc;

using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Invoices.GetInvoice;

namespace ServiceProvider.Api.Controllers;

/// <summary>
/// Invoices of the signed-in Provider's Jobs (Story 5.1, Design Note 5.1-T1). An Invoice is made only by the Customer's approval
/// of the Estimate (<c>POST /api/public/estimates/{token}/approve</c>); the owner is always the signed-in Provider, from the access token.
/// </summary>
[ApiController]
public sealed class InvoicesController(GetInvoiceQueryHandler getInvoiceHandler) : ControllerBase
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
}