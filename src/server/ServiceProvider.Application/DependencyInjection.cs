using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

using ServiceProvider.Application.Auth.SignUp;

namespace ServiceProvider.Application;

public static class DependencyInjection
{
    /// <summary>Registers use cases and application services.</summary>
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        ArgumentNullException.ThrowIfNull(services);

        // Command handlers are plain classes (no MediatR yet: a team decision still open).
        services.AddScoped<SignUpCommandHandler>();

        // The real clock; tests replace it to control "now".
        services.TryAddSingleton(TimeProvider.System);

        return services;
    }
}