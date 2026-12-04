using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

using ServiceProvider.Api.Configuration;
using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Estimates.PublicEstimates;

namespace ServiceProvider.Api.Controllers;

/// <summary>
/// The Customer's view of an Estimate through the link (Story 4.7, Design Note 4.7-T1). Anonymous: the token in the route is the
/// only key. Both routes share one rate limit, and the headers of everything under <c>/api/public</c> are set by a middleware
/// before the rate limiter. The token is never logged.
/// </summary>
[ApiController]
[AllowAnonymous]
[EnableRateLimiting(PublicEstimateRateLimitSettings.PolicyName)]
[Route("api/public/estimates/{token}")]
public sealed class PublicEstimatesController(PublicEstimateQueryHandler handler) : ControllerBase
{
    // The remarks stay on one line on purpose: a line break in them reaches openapi.json as CRLF on Windows
    // and as LF on Linux, so the committed file would never match the CI build.
    /// <summary>Returns the Estimate for the Customer who opened its link (Story 4.7).</summary>
    /// <remarks>No sign-in. The token is the 22 characters after <c>/e/</c> in the link and is compared exactly, also in case. The answer is <c>200</c> with the Customer's view: number, Job title, created day, the company block read live, the Customer's name, address and phone copied on the Estimate, the Line items in the order entered, subtotal, tax name, rate and amount (null with no Taxable item), total, <c>version</c>, and <c>approvedOn</c>, <c>notApprovedOn</c> and <c>customerComment</c> (always null until Stories 4.8 and 4.9); it has no status, Notes, Provider email, Expenses, Profit or ids. The checks run in this order: a token that is not 22 characters of letters, digits, <c>-</c> and <c>_</c>, or that no Estimate has, is <c>404 estimate.link_expired</c> (no database call for a badly shaped one); a Canceled Estimate is <c>410 estimate.canceled</c> with no Estimate data, whatever the link time; an Approved or Not approved Estimate is shown whatever the link time; a Draft whose link has expired, or has no link time after the Job was moved back to Active, is the same <c>404 estimate.link_expired</c>, with the same body as an unknown token. More than 60 requests a minute from one IP, both routes together, is <c>429 rate_limit.exceeded</c>. Every answer has <c>Cache-Control: no-store</c>, <c>X-Robots-Tag: noindex</c> and <c>Referrer-Policy: no-referrer</c>.</remarks>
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

    // The one place of the two answers of a link that gives no Estimate, for both routes.
    private static ObjectResult ToProblem(PublicEstimateOutcome outcome) =>
        ApiProblems.ToResult(outcome == PublicEstimateOutcome.Canceled ? ApiProblems.EstimateCanceled() : ApiProblems.EstimateLinkExpired());
}