using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

using ServiceProvider.Application.Auth;
using ServiceProvider.Application.Auth.ConfirmEmail;
using ServiceProvider.Application.Auth.ResendConfirmation;
using ServiceProvider.Application.Auth.Sessions;
using ServiceProvider.Application.Auth.SignUp;
using ServiceProvider.Application.Status;

namespace ServiceProvider.Application;

public static class DependencyInjection
{
    /// <summary>Registers use cases and application services.</summary>
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        ArgumentNullException.ThrowIfNull(services);

        services.AddScoped<StatusService>();

        // Command handlers are plain classes (no MediatR yet: a team decision still open).
        services.AddScoped<SignUpCommandHandler>();
        services.AddScoped<ConfirmEmailCommandHandler>();
        services.AddScoped<ResendConfirmationCommandHandler>();
        services.AddScoped<IConfirmationEmailDispatcher, ConfirmationEmailDispatcher>();
        services.AddScoped<RefreshTokenRedeemer>();
        services.AddScoped<ISessionIssuer, SessionIssuer>();

        // The real clock; tests replace it to control "now".
        services.TryAddSingleton(TimeProvider.System);

        return services;
    }
}