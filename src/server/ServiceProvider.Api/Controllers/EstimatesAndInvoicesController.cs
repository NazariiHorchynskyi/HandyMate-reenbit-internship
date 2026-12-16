#pragma warning disable CS9113 // Parameter is unread: a stub until the build task (Story 6.7, Design Note 6.7-T1).
using Microsoft.AspNetCore.Mvc;

using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Notifications.GetTabNews;
using ServiceProvider.Application.Notifications.MarkTabSeen;

namespace ServiceProvider.Api.Controllers;

/// <summary>The dots of the Estimates and Invoices screen of the signed-in Provider (Story 6.7, Design Note 6.7-T1). The owner is always the signed-in Provider, from the access token.</summary>
[ApiController]
[Route("api/estimates-and-invoices")]
public sealed class EstimatesAndInvoicesController(
    GetTabNewsQueryHandler tabNewsHandler,
    MarkTabSeenCommandHandler markTabSeenHandler) : ControllerBase
{
    // The remarks stay on one line on purpose: a line break in them reaches openapi.json as \r\n on Windows
    // and \n on Linux, so the committed file would never match the CI build.
    /// <summary>Returns which tabs of the Estimates and Invoices screen have news since the Provider last opened them (Story 6.7).</summary>
    /// <remarks>Never cached (<c>Cache-Control: no-store</c>). A tab has news when a Customer answered one of its documents later than the last <c>POST /api/estimates-and-invoices/{tab}/seen</c> of that tab; a tab that was never opened has news as soon as it has one answer. The two tabs are independent, and reading the notifications list changes neither. There are no parameters.</remarks>
    [HttpGet("news", Name = "GetEstimatesAndInvoicesNews")]
    [ProducesResponseType<TabNewsResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public Task<ActionResult<TabNewsResponse>> GetNewsAsync(CancellationToken cancellationToken)
    {
        throw new NotImplementedException();
    }

    /// <summary>Records that the Provider opened one tab now, which clears that tab's dot (Story 6.7).</summary>
    /// <remarks>Never cached (<c>Cache-Control: no-store</c>). <c>tab</c> is <c>estimates</c> or <c>invoices</c>; anything else is 404. Only that tab's dot clears, and a later answer of its documents brings it back. No notification is read or changed. There is no body.</remarks>
    [HttpPost("{tab}/seen", Name = "MarkEstimatesAndInvoicesTabSeen")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public Task<IActionResult> MarkSeenAsync(string tab, CancellationToken cancellationToken)
    {
        throw new NotImplementedException();
    }
}