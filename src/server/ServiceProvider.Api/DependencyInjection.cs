using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.HttpsPolicy;
using Microsoft.OpenApi;

using ServiceProvider.Api.Configuration;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Status;
using ServiceProvider.Infrastructure.Health;

namespace ServiceProvider.Api;

internal static class DependencyInjection
{
    private static readonly TimeSpan ProductionHstsMaxAge = TimeSpan.FromDays(365);

    // A wrong HSTS value is cached by browsers, so outside production it expires quickly.
    private static readonly TimeSpan NonProductionHstsMaxAge = TimeSpan.FromMinutes(5);

    public static IServiceCollection AddPresentation(this IServiceCollection services, IConfiguration configuration, IHostEnvironment environment)
    {
        // OpenAPI 3.0: NSwag does not fully support the 3.1 default (type arrays such as ["null","string"]).
        services.AddOpenApi(options =>
        {
            options.OpenApiVersion = OpenApiSpecVersion.OpenApi3_0;
            options.AddSchemaTransformer<ErrorCodeSchemaTransformer>();
        });
        services.AddControllers()
            // Keep plain 404s empty; the stable error body is only for unhandled exceptions so far.
            .ConfigureApiBehaviorOptions(options => options.SuppressMapClientErrors = true)
            .ConfigureApplicationPartManager(manager => manager.FeatureProviders.Add(
                new DevEmailControllerFeatureProvider(environment, configuration)));
        services.AddProblemDetails();
        services.AddExceptionHandler<ApiExceptionHandler>();

        services.AddOptions<HstsOptions>().Configure<IHostEnvironment>((options, environment) =>
            options.MaxAge = environment.IsProduction() ? ProductionHstsMaxAge : NonProductionHstsMaxAge);

        services.AddSingleton<IApplicationInfo, ApplicationInfo>();

        var corsSettings = configuration.GetSection(CorsSettings.SectionName).Get<CorsSettings>() ?? new CorsSettings();
        services.AddCors(options => options.AddPolicy(CorsSettings.ClientPolicyName, policy => policy
            .WithOrigins(corsSettings.AllowedOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod()));
        return services;
    }

    public static WebApplication UsePresentation(this WebApplication app)
    {
        app.UseExceptionHandler();

        if (app.Environment.IsDevelopment())
        {
            app.MapOpenApi();
            app.UseSwaggerUI(options => options.SwaggerEndpoint("/openapi/v1.json", "ServiceProvider API v1"));
        }
        else
        {
            app.UseHsts();
        }

        app.UseHttpsRedirection();
        app.UseCors(CorsSettings.ClientPolicyName);

        app.MapControllers();
        MapHealthEndpoints(app);
        return app;
    }

    private static void MapHealthEndpoints(WebApplication app)
    {
        // Status code only (200 or 503): the body stays empty so nothing about the database leaks.
        app.MapHealthChecks("/health/live", new HealthCheckOptions
        {
            Predicate = _ => false,
            ResponseWriter = static (_, _) => Task.CompletedTask,
        });
        app.MapHealthChecks("/health/ready", new HealthCheckOptions
        {
            // The checks themselves are registered by Infrastructure (AddInfrastructure); the endpoint only picks them by tag.
            Predicate = static check => check.Tags.Contains(HealthCheckTags.Ready),
            ResponseWriter = static (_, _) => Task.CompletedTask,
        });
    }
}