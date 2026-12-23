using System.Diagnostics;

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

using ServiceProvider.Api.Configuration;
using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Invoices.PublicInvoices;
using ServiceProvider.Application.Invoices.PublicInvoices.PayInvoice;
using ServiceProvider.Application.Invoices.PublicInvoices.RejectInvoice;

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
public sealed class PublicInvoicesController(
    PublicInvoiceQueryHandler handler,
    PayInvoiceCommandHandler payHandler,
    RejectInvoiceCommandHandler rejectHandler) : ControllerBase
{
    // A valid body is a few bytes: { "version": n }. 16 KB, as the Estimate's answers, refuses anything larger before it is read.
    private const long PayRequestSizeLimit = 16 * 1024;

    // A valid reject is at most about 6 KB: a 1,000-character comment sent fully as \uXXXX escapes, plus the version and the keys.
    // 16 KB leaves room for whitespace; a body over it is refused before it is read, with invoice.comment_too_long on comment.
    private const long RejectRequestSizeLimit = 16 * 1024;

    // The remarks stay on one line on purpose: a line break in them reaches openapi.json as CRLF on Windows
    // and as LF on Linux, so the committed file would never match the CI build.
    /// <summary>Returns the Invoice for the Customer who opened its link (Story 5.9).</summary>
    /// <remarks>No sign-in. The token is the 22 characters after <c>/i/</c> in the link and is compared exactly, also in case. The answer is <c>200</c> with the Customer's view: number, Job title, created day, the company block read live, the Customer's name, address and phone (these and the Job title are the current ones on a <c>Pending</c> or <c>Rejected</c> Invoice and the kept ones on a <c>Paid</c> one), the Line items in the order entered, subtotal, tax name, rate and amount (null with no Taxable item), total, <c>version</c>, and the Customer's answer: <c>paidOn</c>, or <c>rejectedOn</c> with <c>customerComment</c> (null on a Pending one); it has no status, Notes, Provider email, Expenses, Profit or ids. The checks run in this order: a token that is not 22 characters of letters, digits, <c>-</c> and <c>_</c>, or that no Invoice has, is <c>404 invoice.link_expired</c> (no database call for a badly shaped one); a Canceled Invoice is <c>410 invoice.canceled</c> with no Invoice data, whatever the link time; a Paid or Rejected Invoice is shown whatever the link time; a Pending Invoice whose link has expired, or has no link time after the Job was moved back to Active, is the same <c>404 invoice.link_expired</c>, with the same body as an unknown token. More than 60 requests a minute from one IP, the Estimate and Invoice routes together (the answers too), is <c>429 rate_limit.exceeded</c>. Every answer has <c>Cache-Control: no-store</c>, <c>X-Robots-Tag: noindex</c> and <c>Referrer-Policy: no-referrer</c>.</remarks>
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

    /// <summary>The Customer pays the Invoice from its link (Story 5.9); the Job is completed in the same save.</summary>
    /// <remarks>No sign-in; an access token sent along is ignored. The body is <c>{ version }</c>, the <c>version</c> the page read. The checks run in this order: a badly shaped or unknown token, or a deleted Invoice, is <c>404 invoice.link_expired</c> (the same body as the read); a Canceled Invoice is <c>410 invoice.canceled</c>; an Invoice already Paid or Rejected is <c>409 invoice.already_answered</c> with the saved answer in <c>invoiceAnswer</c> (<c>paidOn</c>, <c>rejectedOn</c>, <c>customerComment</c>), whatever the version and the link time; a Pending Invoice whose link has expired, or has no link time, is the same <c>404</c>; another <c>version</c> is <c>409 resource.changed_elsewhere</c> (the Provider changed the Invoice: reload it). The answer is <c>200</c> with the Customer's view, as the read, with <c>paidOn</c> the Provider's day and <c>version</c> raised by 1. The Invoice becomes Paid, its Job Completed and one <c>InvoicePaid</c> event is saved, in one transaction. Of two payments at once one is saved and the other is <c>409 invoice.already_answered</c>; a Job changed at the same moment makes the payment <c>409 resource.changed_elsewhere</c>, and nothing is stored. The same rate limit (one counter with the Estimate routes) and headers as the reads.</remarks>
    [HttpPost("pay", Name = "PayPublicInvoice")]
    [RequestSizeLimit(PayRequestSizeLimit)]
    [ProducesResponseType<PublicInvoiceResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status410Gone, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status429TooManyRequests, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<PublicInvoiceResponse>> PayAsync(string token, PayInvoiceRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        var result = await payHandler.HandleAsync(new PayInvoiceCommand(token, request.Version), cancellationToken);

        return result.Outcome switch
        {
            PayInvoiceOutcome.Paid => PublicInvoiceResponse.From(result.View!),
            PayInvoiceOutcome.Canceled => ToProblem(PublicInvoiceOutcome.Canceled),
            PayInvoiceOutcome.AlreadyAnswered => ApiProblems.ToResult(ApiProblems.InvoiceAlreadyAnswered(
                new ApiInvoiceAnswer(result.Answer!.PaidOn, result.Answer.PaymentMethod, result.Answer.RejectedOn, result.Answer.CustomerComment))),
            PayInvoiceOutcome.ChangedElsewhere => ApiProblems.ToResult(ApiProblems.Conflict()),
            PayInvoiceOutcome.LinkExpired => ToProblem(PublicInvoiceOutcome.LinkExpired),
            _ => throw new UnreachableException($"Unknown pay outcome {result.Outcome}."),
        };
    }

    /// <summary>The Customer rejects the Invoice from its link with a comment (Story 5.10).</summary>
    /// <remarks>No sign-in; an access token sent along is ignored. The body is <c>{ version, comment }</c>. The checks run in this order: a badly shaped or unknown token, or a deleted Invoice, is <c>404 invoice.link_expired</c> (the same body as the read); a Canceled Invoice is <c>410 invoice.canceled</c>; an Invoice already Paid or Rejected is <c>409 invoice.already_answered</c> with the saved answer in <c>invoiceAnswer</c> (<c>paidOn</c>, <c>rejectedOn</c>, <c>customerComment</c>), whatever the version and the link time; a Pending Invoice whose link has expired, or has no link time, is the same <c>404</c>; another <c>version</c> is <c>409 resource.changed_elsewhere</c> (the Provider changed the Invoice: reload it); then, last, the comment: missing, empty or spaces only is <c>400 validation.failed</c> with <c>invoice.comment_required</c> on <c>comment</c>, and over 1,000 characters after trimming, or a body over 16 KB, the same with <c>invoice.comment_too_long</c>. The comment is stored trimmed, line breaks inside kept, as plain text. The answer is <c>200</c> with the Customer's view, as the read, with <c>rejectedOn</c> the Provider's day, <c>customerComment</c> and <c>version</c> raised by 1. The Invoice becomes Rejected and one <c>InvoiceRejected</c> event is saved, in one transaction; its Job is not changed. Of two answers at once one is saved and the other is <c>409 invoice.already_answered</c>; a change of the Invoice at the same moment makes the rejection <c>409 resource.changed_elsewhere</c>, and nothing is stored. The same rate limit (one counter with the Estimate routes) and headers as the reads.</remarks>
    [HttpPost("reject", Name = "RejectPublicInvoice")]
    [RequestSizeLimit(RejectRequestSizeLimit)]
    [OverSizeLimitFieldError(InvoiceCommentValidator.CommentField, ErrorCodes.InvoiceCommentTooLong)]
    [ProducesResponseType<PublicInvoiceResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status410Gone, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status429TooManyRequests, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<PublicInvoiceResponse>> RejectAsync(string token, RejectInvoiceRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        var result = await rejectHandler.HandleAsync(new RejectInvoiceCommand(token, request.Version, request.Comment), cancellationToken);

        return result.Outcome switch
        {
            RejectInvoiceOutcome.Rejected => PublicInvoiceResponse.From(result.View!),
            RejectInvoiceOutcome.Canceled => ToProblem(PublicInvoiceOutcome.Canceled),
            RejectInvoiceOutcome.AlreadyAnswered => ApiProblems.ToResult(ApiProblems.InvoiceAlreadyAnswered(
                new ApiInvoiceAnswer(result.Answer!.PaidOn, result.Answer.PaymentMethod, result.Answer.RejectedOn, result.Answer.CustomerComment))),
            RejectInvoiceOutcome.ChangedElsewhere => ApiProblems.ToResult(ApiProblems.Conflict()),
            RejectInvoiceOutcome.Invalid => ApiProblems.ToResult(ApiProblems.ValidationFailed([.. result.Errors.Select(error => new ApiFieldError(error.Field, error.Code))])),
            RejectInvoiceOutcome.LinkExpired => ToProblem(PublicInvoiceOutcome.LinkExpired),
            _ => throw new UnreachableException($"Unknown reject outcome {result.Outcome}."),
        };
    }

    // The one place of the two answers of a link that gives no Invoice, for every route.
    private static ObjectResult ToProblem(PublicInvoiceOutcome outcome) =>
        ApiProblems.ToResult(outcome == PublicInvoiceOutcome.Canceled ? ApiProblems.InvoiceCanceled() : ApiProblems.InvoiceLinkExpired());
}