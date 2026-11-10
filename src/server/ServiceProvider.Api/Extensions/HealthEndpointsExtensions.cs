using Microsoft.AspNetCore.Diagnostics.HealthChecks;

using ServiceProvider.Infrastructure.Health;

namespace ServiceProvider.Api.Extensions;

internal static class HealthEndpointsExtensions
{
    public static WebApplication MapHealthEndpoints(this WebApplication app)
    {
        // Status code only (200 or 503): the body stays empty so nothing about the database leaks.
        // Anonymous: Docker Compose and Azure call them without a token.
        app.MapHealthChecks("/health/live", new HealthCheckOptions
        {
            Predicate = _ => false,
            ResponseWriter = static (_, _) => Task.CompletedTask,
        }).AllowAnonymous();
        app.MapHealthChecks("/health/ready", new HealthCheckOptions
        {
            // The checks themselves are registered by Infrastructure (AddInfrastructure); the endpoint only picks them by tag.
            Predicate = static check => check.Tags.Contains(HealthCheckTags.Ready),
            ResponseWriter = static (_, _) => Task.CompletedTask,
        }).AllowAnonymous();

        return app;
    }
}