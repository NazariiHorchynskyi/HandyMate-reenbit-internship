using ServiceProvider.Api.Configuration;
using ServiceProvider.Api.Realtime;
using ServiceProvider.Application.Realtime;

namespace ServiceProvider.Api.Extensions;

internal static class RealtimeExtensions
{
    /// <summary>The two SignalR hubs of live updates (Story 6.7, live updates T1) and the publisher the handlers call after a save.</summary>
    public static IServiceCollection AddRealtime(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddSignalR();
        services.AddOptions<CustomerHubOptions>()
            .Bind(configuration.GetSection(CustomerHubOptions.SectionName))
            .Validate(
                settings => settings.MaxConnectionsPerIp > 0 && settings.WatchTimeout > TimeSpan.Zero && settings.MaximumReceiveMessageSize > 0,
                $"{CustomerHubOptions.SectionName}: MaxConnectionsPerIp, WatchTimeout and MaximumReceiveMessageSize must be greater than zero.")
            .ValidateOnStart();
        services.AddScoped<IRealtimePublisher, HubRealtimePublisher>();
        return services;
    }

    /// <summary>Maps <c>/hubs/provider</c> and <c>/hubs/customer</c> (anonymous, under the public rate limit of the document routes).</summary>
    public static WebApplication MapRealtime(this WebApplication app)
    {
        app.MapHub<ProviderHub>(RealtimeContract.ProviderHubPath);
        app.MapHub<CustomerHub>(RealtimeContract.CustomerHubPath)
            .AllowAnonymous()
            .RequireRateLimiting(PublicEstimateRateLimitSettings.PolicyName);
        return app;
    }
}
