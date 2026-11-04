using Microsoft.AspNetCore.Mvc;

using ServiceProvider.Api.Dto;
using ServiceProvider.Application.Status;

namespace ServiceProvider.Api.Controllers;

[ApiController]
[Route("api/status")]
public sealed class StatusController(StatusService statusService) : ControllerBase
{
    /// <summary>Reports the application version, environment and last applied migration.</summary>
    [HttpGet(Name = "GetStatus")]
    [ProducesResponseType<StatusResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, "application/problem+json")]
    public async Task<ActionResult<StatusResponse>> GetAsync(CancellationToken cancellationToken)
    {
        var status = await statusService.GetAsync(cancellationToken);
        return new StatusResponse(status.Version, status.Environment, status.LastMigration);
    }
}