using Microsoft.AspNetCore.Http.Metadata;
using Microsoft.AspNetCore.HttpsPolicy;
using Microsoft.OpenApi;

using ServiceProvider.Api.Configuration;
using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Extensions;
using ServiceProvider.Application.Status;

namespace ServiceProvider.Api;

internal static class DependencyInjection
{
    private static readonly TimeSpan ProductionHstsMaxAge = TimeSpan.FromDays(365);

    // A wrong HSTS value is cached by browsers, so outside production it expires quickly.
    private static readonly TimeSpan NonProductionHstsMaxAge = TimeSpan.FromMinutes(5);

    public static IServiceCollection AddPresentation(this IServiceCollection services, IConfiguration configuration)
    {
        // OpenAPI 3.0: NSwag does not fully support the 3.1 default (type arrays such as ["null","string"]).
        services.AddOpenApi(options =>
        {
            options.OpenApiVersion = OpenApiSpecVersion.OpenApi3_0;
            options.AddSchemaTransformer<ErrorCodeSchemaTransformer>();

            // A nullable number that the API reads only as a JSON number (the tax rate) is described as one.
            options.AddSchemaTransformer<StrictNumberSchemaTransformer>();

            // An uploaded file is written inline (type string, format binary) instead of as a reference to an IFormFile schema:
            // NSwag then emits its FileParameter interface for the upload method, and the generated client compiles.
            options.AddDocumentTransformer<InlineFormFileSchemaTransformer>();
        });
        services.AddControllers()
            .ConfigureApiBehaviorOptions(options =>
            {
                // Keep plain 404s empty; error bodies come only from ApiProblems and ApiExceptionHandler.
                options.SuppressMapClientErrors = true;

                // [ApiController] answers an unreadable body (bad JSON, wrong types) with 400 before the action runs.
                // Return our format with a code instead of the default ValidationProblemDetails: its messages
                // come from the JSON parser and are not stable codes the client could map to text.
                // A body over the size limit of its endpoint (the logo upload) is cut off while the form is read, which also
                // lands here: it gets the field error the client can show, not the bare one.
                options.InvalidModelStateResponseFactory = context => IsOverRequestSizeLimit(context.HttpContext)
                    ? ApiProblems.ToResult(ApiProblems.ValidationFailed([new ApiFieldError("logo", ErrorCodes.LogoTooLarge)]))
                    : ApiProblems.ToResult(ApiProblems.ValidationFailed());
            });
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

        services.AddForwardedHeaders(configuration);
        services.AddJwtAuthentication();
        services.AddRateLimiting(configuration);
        return services;
    }

    // The declared body length (Content-Length) is over the limit set on the endpoint with [RequestSizeLimit]. Only the logo
    // upload has one, so the field is "logo".
    internal static bool IsOverRequestSizeLimit(HttpContext httpContext) =>
        httpContext.GetEndpoint()?.Metadata.GetMetadata<IRequestSizeLimitMetadata>()?.MaxRequestBodySize is { } limit
        && httpContext.Request.ContentLength > limit;

    public static WebApplication UsePresentation(this WebApplication app)
    {
        // First, so HSTS, HTTPS redirection and the rate limiter see the client, not the ingress.
        app.UseForwardedHeaders();

        app.UseExceptionHandler();

        if (app.Environment.IsDevelopment())
        {
            app.MapOpenApi().AllowAnonymous();
            app.UseSwaggerUI(options => options.SwaggerEndpoint("/openapi/v1.json", "ServiceProvider API v1"));
        }
        else
        {
            app.UseHsts();
        }

        app.UseHttpsRedirection();
        app.UseCors(CorsSettings.ClientPolicyName);
        app.UseAuthentication();
        app.UseAuthorization();
        app.UseRateLimiter();

        app.MapControllers();
        app.MapHealthEndpoints();
        return app;
    }
}