namespace ServiceProvider.Infrastructure.Health;

/// <summary>Tags that group health checks. The Api maps an endpoint to a tag, so the check itself can stay internal here.</summary>
public static class HealthCheckTags
{
    /// <summary>Checks that must pass before the application can serve requests.</summary>
    public const string Ready = "ready";
}