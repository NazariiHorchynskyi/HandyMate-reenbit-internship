using System.Diagnostics;

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

using ServiceProvider.Api.Configuration;
using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Estimates.PublicEstimates;
using ServiceProvider.Application.Estimates.PublicEstimates.AnswerEstimate;

namespace ServiceProvider.Api.Controllers;

/// <summary>
/// The Customer's view of an Estimate through the link (Story 4.7, Design Note 4.7-T1) and the Customer's answer (Stories 4.8 and
/// 4.9, Design Note 4.8-T1). Anonymous: the token in the route is the only key, and an access token sent along is ignored. Every
/// route shares one rate limit, and the headers of everything under <c>/api/public</c> are set by a middleware
/// before the rate limiter. The token is never logged.
/// </summary>
[ApiController]
[AllowAnonymous]
[EnableRateLimiting(PublicEstimateRateLimitSettings.PolicyName)]
[Route("api/public/estimates/{token}")]
public sealed class PublicEstimatesController(PublicEstimateQueryHandler handler, AnswerEstimateCommandHandler answerHandler) : ControllerBase
{
    // A valid answer is at most about 6 KB: a 1,000-character comment sent fully as \uXXXX escapes, plus the version and the keys.
    // 16 KB leaves room for whitespace; a body over it is refused before it is read: on reject with estimate.comment_too_long on
    // comment (a long paste is the only way to get there), on approve with a bare validation.failed.
    private const long AnswerRequestSizeLimit = 16 * 1024;

    // The remarks stay on one line on purpose: a line break in them reaches openapi.json as CRLF on Windows
    // and as LF on Linux, so the committed file would never match the CI build.
    /// <summary>Returns the Estimate for the Customer who opened its link (Story 4.7).</summary>
    /// <remarks>No sign-in. The token is the 22 characters after <c>/e/</c> in the link and is compared exactly, also in case. The answer is <c>200</c> with the Customer's view: number, Job title, created day, the company block read live, the Customer's name, address and phone (these and the Job title are the current ones on a <c>Draft</c> or <c>NotApproved</c> Estimate and the kept ones on an <c>Approved</c> one), the Line items in the order entered, subtotal, tax name, rate and amount (null with no Taxable item), total, <c>version</c>, and the Customer's answer: <c>approvedOn</c>, or <c>notApprovedOn</c> with <c>customerComment</c> (null on a Draft); it has no status, Notes, Provider email, Expenses, Profit or ids. The checks run in this order: a token that is not 22 characters of letters, digits, <c>-</c> and <c>_</c>, or that no Estimate has, is <c>404 estimate.link_expired</c> (no database call for a badly shaped one); a Canceled Estimate is <c>410 estimate.canceled</c> with no Estimate data, whatever the link time; an Approved or Not approved Estimate is shown whatever the link time; a Draft whose link has expired, or has no link time after the Job was moved back to Active, is the same <c>404 estimate.link_expired</c>, with the same body as an unknown token. More than 60 requests a minute from one IP, every public route together (the answers too), is <c>429 rate_limit.exceeded</c>. Every answer has <c>Cache-Control: no-store</c>, <c>X-Robots-Tag: noindex</c> and <c>Referrer-Policy: no-referrer</c>.</remarks>
    [HttpGet(Name = "GetPublicEstimate")]
    [ProducesResponseType<PublicEstimateResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status410Gone, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status429TooManyRequests, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<PublicEstimateResponse>> GetAsync(string token, CancellationToken cancellationToken)
    {
        var result = await handler.GetDocumentAsync(new PublicEstimateQuery(token), cancellationToken);

        return result.Outcome == PublicEstimateOutcome.Found ? PublicEstimateResponse.From(result.Value!) : ToProblem(result.Outcome);
    }

    /// <summary>Returns only the version of the Estimate, for the Customer's page to poll (Story 4.7).</summary>
    /// <remarks>The same token, checks, <c>404 estimate.link_expired</c>, <c>410 estimate.canceled</c>, rate limit and headers as the document route; the answer is <c>200</c> with <c>{ version }</c>, the same number as in the document. The page reloads the document when it changes.</remarks>
    [HttpGet("version", Name = "GetPublicEstimateVersion")]
    [ProducesResponseType<PublicEstimateVersionResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status410Gone, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status429TooManyRequests, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<PublicEstimateVersionResponse>> GetVersionAsync(string token, CancellationToken cancellationToken)
    {
        var result = await handler.GetVersionAsync(new PublicEstimateQuery(token), cancellationToken);

        return result.Outcome == PublicEstimateOutcome.Found ? new PublicEstimateVersionResponse(result.Value!.Version) : ToProblem(result.Outcome);
    }

    /// <summary>The Customer approves the Estimate from its link (Story 4.8); the Job's Pending Invoice is made in the same save (Story 5.1).</summary>
    /// <remarks>No sign-in; an access token sent along is ignored. The body is <c>{ version }</c>, the <c>version</c> the page read. The checks run in this order: a badly shaped or unknown token, or a deleted Estimate, is <c>404 estimate.link_expired</c> (the same body as the read); a Canceled Estimate is <c>410 estimate.canceled</c>; an Estimate already Approved or Not approved is <c>409 estimate.already_answered</c> with the saved answer in <c>answer</c> (<c>approvedOn</c>, <c>notApprovedOn</c>, <c>customerComment</c>), whatever the version; a Draft whose link has expired is the same <c>404</c>; another <c>version</c> is <c>409 resource.changed_elsewhere</c> (the Provider changed the Estimate: reload it). The answer is <c>200</c> with the Customer's view, as the read, with <c>approvedOn</c> the Provider's day, the Job and Customer details kept as they are at this moment, also when they changed after the page was read, and <c>version</c> raised by 1; the view does not mention the Invoice. The approval also makes the Job's Pending Invoice, with the Estimate's items and money and the Provider's next Invoice number (<c>I-0001</c>), in the same save; a Job that already has an Invoice keeps it and gets no second one. Of two answers at once one is saved and the other is <c>409 estimate.already_answered</c>; a Provider's save at the same moment (a profile or tax change, a new number) makes the approval <c>409 resource.changed_elsewhere</c>, and nothing is stored. The same rate limit and headers as the reads.</remarks>
    [HttpPost("approve", Name = "ApprovePublicEstimate")]
    [RequestSizeLimit(AnswerRequestSizeLimit)]
    [ProducesResponseType<PublicEstimateResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status410Gone, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status429TooManyRequests, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<PublicEstimateResponse>> ApproveAsync(string token, ApproveEstimateRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        var result = await answerHandler.HandleAsync(new AnswerEstimateCommand(token, EstimateAnswer.Approve, request.Version), cancellationToken);
        return ToResult(result);
    }

    /// <summary>The Customer rejects the Estimate from its link with a comment (Story 4.9).</summary>
    /// <remarks>No sign-in; an access token sent along is ignored. The body is <c>{ version, comment }</c>. The same checks, in the same order, as approve; then, last, the comment: missing, empty or spaces only is <c>400 validation.failed</c> with <c>estimate.comment_required</c> on <c>comment</c>, and over 1,000 characters after trimming, or a body over 16 KB, the same with <c>estimate.comment_too_long</c>. The comment is stored trimmed, line breaks inside kept, as plain text. The answer is <c>200</c> with the Customer's view, with <c>notApprovedOn</c> the Provider's day, <c>customerComment</c> and <c>version</c> raised by 1. The same rate limit and headers as the reads.</remarks>
    [HttpPost("reject", Name = "RejectPublicEstimate")]
    [RequestSizeLimit(AnswerRequestSizeLimit)]
    [OverSizeLimitFieldError(EstimateCommentValidator.CommentField, ErrorCodes.EstimateCommentTooLong)]
    [ProducesResponseType<PublicEstimateResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status410Gone, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status429TooManyRequests, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<PublicEstimateResponse>> RejectAsync(string token, RejectEstimateRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        var result = await answerHandler.HandleAsync(new AnswerEstimateCommand(token, EstimateAnswer.Reject, request.Version, request.Comment), cancellationToken);
        return ToResult(result);
    }

    private static ActionResult<PublicEstimateResponse> ToResult(AnswerEstimateResult result) => result.Outcome switch
    {
        AnswerEstimateOutcome.Answered => PublicEstimateResponse.From(result.View!),
        AnswerEstimateOutcome.Canceled => ToProblem(PublicEstimateOutcome.Canceled),
        AnswerEstimateOutcome.AlreadyAnswered => ApiProblems.ToResult(ApiProblems.EstimateAlreadyAnswered(
            new ApiEstimateAnswer(result.Answer!.ApprovedOn, result.Answer.NotApprovedOn, result.Answer.CustomerComment))),
        AnswerEstimateOutcome.ChangedElsewhere => ApiProblems.ToResult(ApiProblems.Conflict()),
        AnswerEstimateOutcome.Invalid => ApiProblems.ToResult(ApiProblems.ValidationFailed([.. result.Errors.Select(error => new ApiFieldError(error.Field, error.Code))])),
        AnswerEstimateOutcome.LinkExpired => ToProblem(PublicEstimateOutcome.LinkExpired),
        _ => throw new UnreachableException($"Unknown answer outcome {result.Outcome}."),
    };

    // The one place of the two answers of a link that gives no Estimate, for every route.
    private static ObjectResult ToProblem(PublicEstimateOutcome outcome) =>
        ApiProblems.ToResult(outcome == PublicEstimateOutcome.Canceled ? ApiProblems.EstimateCanceled() : ApiProblems.EstimateLinkExpired());
}