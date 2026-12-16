using Microsoft.AspNetCore.Mvc;

using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Notifications.GetHasNewNotifications;
using ServiceProvider.Application.Notifications.ReadNotifications;

namespace ServiceProvider.Api.Controllers;

/// <summary>The Notifications screen and the bell of the signed-in Provider (Story 6.7, Design Note 6.7-T1). The owner is always the signed-in Provider, from the access token.</summary>
[ApiController]
[Route("api/notifications")]
public sealed class NotificationsController(
    ReadNotificationsCommandHandler readNotificationsHandler,
    GetHasNewNotificationsQueryHandler hasNewHandler) : ControllerBase
{
    // The remarks stay on one line on purpose: a line break in them reaches openapi.json as \r\n on Windows
    // and \n on Linux, so the committed file would never match the CI build.
    /// <summary>Returns the notifications the Provider has not read, newest first, and marks exactly those read (Story 6.7).</summary>
    /// <remarks>Never cached (<c>Cache-Control: no-store</c>). A <c>POST</c> on purpose: it changes the read state, so a <c>GET</c> repeated by the service worker, a retry interceptor or a prefetch would lose unseen cards. The list is never paged or capped and holds only unread rows, newest first (by the time the Customer answered, then the id); a row it returns is read from now on and never returned again. Every value is a copy made when the Customer answered, so a renamed Job or a deleted document changes nothing. <c>comment</c> is set only for a rejection. Reading the list does not clear the dots of the Estimates and Invoices tabs. There are no parameters and no body.</remarks>
    [HttpPost(Name = "ReadNotifications")]
    [ProducesResponseType<NotificationsResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<NotificationsResponse>> ReadAsync(CancellationToken cancellationToken)
    {
        Response.Headers.CacheControl = "no-store";

        return NotificationsResponse.From(await readNotificationsHandler.HandleAsync(new ReadNotificationsCommand(), cancellationToken));
    }

    /// <summary>Returns whether the bell shows a dot: the Provider has at least one notification they have not read (Story 6.7).</summary>
    /// <remarks>Never cached (<c>Cache-Control: no-store</c>). An existence check, never a count. It becomes false once <c>POST /api/notifications</c> has returned the unread cards, and true again on the next Customer answer. There are no parameters.</remarks>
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