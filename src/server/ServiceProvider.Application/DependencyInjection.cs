using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Application.Status;

namespace ServiceProvider.Application;

public static class DependencyInjection
{
    /// <summary>Registers use cases and application services.</summary>
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        ArgumentNullException.ThrowIfNull(services);

        services.AddScoped<StatusService>();

        return services;
    }
}