using Microsoft.AspNetCore.Http.Connections;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Options;

using ServiceProvider.Api.Configuration;
using ServiceProvider.Api.Realtime;
using ServiceProvider.Application.Realtime;

namespace ServiceProvider.Api.Extensions;

internal static class RealtimeExtensions
{
    /// <summary>
    /// The two SignalR hubs of live updates (Story 6.7, live updates T1): the publisher the handlers call after a save, the Customer
    /// hub's limits and its connection counter.
    /// </summary>
    public static IServiceCollection AddRealtime(this IServiceCollection services, IConfiguration configuration)
    {
        // AddHubOptions marks the Customer hub's own options as set: without it SignalR ignores HubOptions<CustomerHub> and reads the
        // global ones (32 KB), so the size limit below would never apply.
        services.AddSignalR().AddHubOptions<CustomerHub>(_ => { });
        services.AddOptions<CustomerHubOptions>()
            .Bind(configuration.GetSection(CustomerHubOptions.SectionName))
            .Validate(
                settings => settings.MaxConnectionsPerIp > 0
                    && settings.WatchTimeout > TimeSpan.Zero
                    && settings.WatchTimeout <= CustomerHubOptions.MaxWatchTimeout
                    && settings.MaximumReceiveMessageSize > 0,
                $"{CustomerHubOptions.SectionName}: MaxConnectionsPerIp, WatchTimeout and MaximumReceiveMessageSize must be greater than zero, and WatchTimeout at most {CustomerHubOptions.MaxWatchTimeout}.")
            .ValidateOnStart();
        services.AddOptions<ProviderHubOptions>()
            .Bind(configuration.GetSection(ProviderHubOptions.SectionName))
            .Validate(
                settings => settings.SessionCheckInterval > TimeSpan.Zero
                    && settings.SessionCheckInterval <= ProviderHubOptions.MaxSessionCheckInterval
                    && settings.MaxFailedSessionChecks > 0,
                $"{ProviderHubOptions.SectionName}: SessionCheckInterval must be greater than zero and at most {ProviderHubOptions.MaxSessionCheckInterval}, and MaxFailedSessionChecks greater than zero.")
            .ValidateOnStart();
        services.AddSingleton<CustomerConnectionCounter>();
        services.AddScoped<IRealtimePublisher, HubRealtimePublisher>();

        // The Customer hub reads small messages only: a larger one closes the connection (decision 3). Detailed errors stay off.
        services.AddOptions<HubOptions<CustomerHub>>()
            .Configure<IOptions<CustomerHubOptions>>((hub, customer) => hub.MaximumReceiveMessageSize = customer.Value.MaximumReceiveMessageSize);
        return services;
    }

    /// <summary>
    /// Maps <c>/hubs/provider</c> (signed in, by the fallback policy; closed when its access token expires, no rate limit) and
    /// <c>/hubs/customer</c> (anonymous, under the public rate limit of the document routes).
    /// </summary>
    public static WebApplication MapRealtime(this WebApplication app)
    {
        app.MapHub<ProviderHub>(RealtimeContract.ProviderHubPath, ConfigureProviderHub);
        app.MapHub<CustomerHub>(RealtimeContract.CustomerHubPath)
            .AllowAnonymous()
            .RequireRateLimiting(PublicEstimateRateLimitSettings.PolicyName);
        return app;
    }

    private static void ConfigureProviderHub(HttpConnectionDispatcherOptions options) => options.CloseOnAuthenticationExpiration = true;
}