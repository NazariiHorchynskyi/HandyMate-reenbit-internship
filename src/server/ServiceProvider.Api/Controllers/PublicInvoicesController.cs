using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

using ServiceProvider.Api.Configuration;
using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Invoices.PublicInvoices;

namespace ServiceProvider.Api.Controllers;

/// <summary>
/// The Customer's view of an Invoice through the link (Story 5.9, Design Note 5.9-T1), the twin of <see cref="PublicEstimatesController"/>.
/// Anonymous: the token in the route is the only key, and an access token sent along is ignored. It uses the Estimate routes' rate
/// limit policy, so one counter per IP covers both links; the headers of everything under <c>/api/public</c> are set by a
/// middleware before the rate limiter. The token is never logged.
/// </summary>
[ApiController]
[AllowAnonymous]
[EnableRateLimiting(PublicEstimateRateLimitSettings.PolicyName)]
[Route("api/public/invoices/{token}")]
public sealed class PublicInvoicesController(PublicInvoiceQueryHandler handler) : ControllerBase
{
    // The remarks stay on one line on purpose: a line break in them reaches openapi.json as CRLF on Windows
    // and as LF on Linux, so the committed file would never match the CI build.
    /// <summary>Returns the Invoice for the Customer who opened its link (Story 5.9).</summary>
    /// <remarks>No sign-in. The token is the 22 characters after <c>/i/</c> in the link and is compared exactly, also in case. The answer is <c>200</c> with the Customer's view: number, Job title, created day, the company block read live, the Customer's name, address and phone copied on the Invoice, the Line items in the order entered, subtotal, tax name, rate and amount (null with no Taxable item), total, <c>version</c>, and the Customer's answer: <c>paidOn</c>, or <c>rejectedOn</c> with <c>customerComment</c> (null on a Pending one); it has no status, Notes, Provider email, Expenses, Profit or ids. The checks run in this order: a token that is not 22 characters of letters, digits, <c>-</c> and <c>_</c>, or that no Invoice has, is <c>404 invoice.link_expired</c> (no database call for a badly shaped one); a Canceled Invoice is <c>410 invoice.canceled</c> with no Invoice data, whatever the link time; a Paid or Rejected Invoice is shown whatever the link time; a Pending Invoice whose link has expired, or has no link time after the Job was moved back to Active, is the same <c>404 invoice.link_expired</c>, with the same body as an unknown token. More than 60 requests a minute from one IP, the Estimate and Invoice routes together (the answers too), is <c>429 rate_limit.exceeded</c>. Every answer has <c>Cache-Control: no-store</c>, <c>X-Robots-Tag: noindex</c> and <c>Referrer-Policy: no-referrer</c>.</remarks>
    [HttpGet(Name = "GetPublicInvoice")]
    [ProducesResponseType<PublicInvoiceResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status410Gone, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status429TooManyRequests, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<PublicInvoiceResponse>> GetAsync(string token, CancellationToken cancellationToken)
    {
        var result = await handler.GetDocumentAsync(new PublicInvoiceQuery(token), cancellationToken);

        return result.Outcome == PublicInvoiceOutcome.Found ? PublicInvoiceResponse.From(result.Value!) : ToProblem(result.Outcome);
    }

    /// <summary>Returns only the version of the Invoice, for the Customer's page to poll (Story 5.9).</summary>
    /// <remarks>The same token, checks, <c>404 invoice.link_expired</c>, <c>410 invoice.canceled</c>, rate limit and headers as the document route; the answer is <c>200</c> with <c>{ version }</c>, the same number as in the document. The page reloads the document when it changes.</remarks>
    [HttpGet("version", Name = "GetPublicInvoiceVersion")]
    [ProducesResponseType<PublicInvoiceVersionResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status410Gone, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status429TooManyRequests, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<PublicInvoiceVersionResponse>> GetVersionAsync(string token, CancellationToken cancellationToken)
    {
        var result = await handler.GetVersionAsync(new PublicInvoiceQuery(token), cancellationToken);

        return result.Outcome == PublicInvoiceOutcome.Found ? new PublicInvoiceVersionResponse(result.Value!.Version) : ToProblem(result.Outcome);
    }

    // The one place of the two answers of a link that gives no Invoice, for every route.
    private static ObjectResult ToProblem(PublicInvoiceOutcome outcome) =>
        ApiProblems.ToResult(outcome == PublicInvoiceOutcome.Canceled ? ApiProblems.InvoiceCanceled() : ApiProblems.InvoiceLinkExpired());
}