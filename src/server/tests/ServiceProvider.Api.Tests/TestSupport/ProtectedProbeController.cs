using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.DependencyInjection;

namespace ServiceProvider.Api.Tests.TestSupport;

/// <summary>
/// A protected endpoint that exists only in tests (added with <see cref="AddTo"/>), so the fallback
/// policy can be tested before the API has a real protected endpoint, and production gets no extra endpoint.
/// </summary>
[ApiController]
[Route(Path)]
public sealed class ProtectedProbeController : ControllerBase
{
    public const string Path = "test/protected-probe";

    /// <summary>Makes MVC find this controller: by default it looks only in the API assembly.</summary>
    public static void AddTo(IServiceCollection services) =>
        services.AddControllers().AddApplicationPart(typeof(ProtectedProbeController).Assembly);

    /// <summary>No [Authorize]: protected only by the fallback policy. Returns the claims the API reads.</summary>
    [HttpGet]
    public ActionResult<ProbeResponse> Get() =>
        new ProbeResponse(User.FindFirst("sub")?.Value, User.FindFirst("provider_id")?.Value);

    public sealed record ProbeResponse(string? Sub, string? ProviderId);
}