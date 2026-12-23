using Microsoft.AspNetCore.Mvc;

using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Notifications.GetHasNewNotifications;
using ServiceProvider.Application.Notifications.ListNotifications;
using ServiceProvider.Application.Notifications.MarkNotificationsRead;

namespace ServiceProvider.Api.Controllers;

/// <summary>The Notifications screen and the bell of the signed-in Provider (Story 6.7, Design Note 6.7-T1). The owner is always the signed-in Provider, from the access token.</summary>
[ApiController]
[Route("api/notifications")]
public sealed class NotificationsController(
    ListNotificationsQueryHandler listHandler,
    MarkNotificationsReadCommandHandler markReadHandler,
    GetHasNewNotificationsQueryHandler hasNewHandler) : ControllerBase
{
    // The remarks stay on one line on purpose: a line break in them reaches openapi.json as \r\n on Windows
    // and \n on Linux, so the committed file would never match the CI build.
    /// <summary>Returns the notifications the Provider has not read, newest first (Story 6.7).</summary>
    /// <remarks>Never cached (<c>Cache-Control: no-store</c>). It changes nothing, so it is safe to repeat: the client marks the cards read with <c>POST /api/notifications/read</c> once they are on the screen. The list is never paged or capped and holds only unread rows, newest first (by the time the Customer answered, then the id). Every value is a copy made when the Customer answered, so a renamed Job or a deleted document changes nothing. <c>comment</c> is set only for a rejection. There are no parameters.</remarks>
    [HttpGet(Name = "ListNotifications")]
    [ProducesResponseType<NotificationsResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<NotificationsResponse>> ListAsync(CancellationToken cancellationToken)
    {
        Response.Headers.CacheControl = "no-store";

        return NotificationsResponse.From(await listHandler.HandleAsync(new ListNotificationsQuery(), cancellationToken));
    }

    /// <summary>Marks the notifications sent read (Story 6.7).</summary>
    /// <remarks>Send the ids of the cards that were on the screen: only those become read, so an answer that arrived after the list stays new. An id that is unknown, another Provider's, already read or repeated is skipped without an error, and an empty list changes nothing, so the request is safe to repeat. The answer is <c>204</c> with no body. A body without <c>ids</c> is <c>400 validation.failed</c>. The dots of the Estimates and Invoices tabs do not clear.</remarks>
    [HttpPost("read", Name = "MarkNotificationsRead")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<IActionResult> MarkReadAsync(MarkNotificationsReadRequest request, CancellationToken cancellationToken)
    {
        await markReadHandler.HandleAsync(new MarkNotificationsReadCommand(request.Ids), cancellationToken);
        return NoContent();
    }

    /// <summary>Returns whether the bell shows a dot: the Provider has at least one notification they have not read (Story 6.7).</summary>
    /// <remarks>Never cached (<c>Cache-Control: no-store</c>). An existence check, never a count. It becomes false once <c>POST /api/notifications/read</c> has marked every unread card, and true again on the next Customer answer. There are no parameters.</remarks>
    [HttpGet("has-new", Name = "GetHasNewNotifications")]
    [ProducesResponseType<HasNewNotificationsResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<HasNewNotificationsResponse>> GetHasNewAsync(CancellationToken cancellationToken)
    {
        Response.Headers.CacheControl = "no-store";

        return new HasNewNotificationsResponse(await hasNewHandler.HandleAsync(new GetHasNewNotificationsQuery(), cancellationToken));
    }
}