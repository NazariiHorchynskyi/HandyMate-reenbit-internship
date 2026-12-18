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

            // An enum used only as a nullable property is written with its names alone, so the client gets the real enum.
            options.AddSchemaTransformer<NullableEnumSchemaTransformer>();

            // The Estimate Line item limits (count and quantity) from EstimateRules; the client builds its texts from them.
            options.AddSchemaTransformer<EstimateLimitsSchemaTransformer>();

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
                // A body over the size limit of its endpoint is cut off while it is read, which also lands here. An endpoint
                // marked [OverSizeLimitFieldError] (the logo upload) gets that field error, which the client can show; any
                // other endpoint gets the bare one.
                options.InvalidModelStateResponseFactory = context => OverSizeLimitFieldError(context.HttpContext) is { } fieldError
                    ? ApiProblems.ToResult(ApiProblems.ValidationFailed([fieldError]))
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
        services.AddRealtime(configuration);
        services.AddDocumentLinkTokenRedaction();
        return services;
    }

    // The field error of an endpoint marked [OverSizeLimitFieldError] whose declared body length (Content-Length) is over the
    // limit set with [RequestSizeLimit]; null for any other request.
    internal static ApiFieldError? OverSizeLimitFieldError(HttpContext httpContext)
    {
        var metadata = httpContext.GetEndpoint()?.Metadata;
        return metadata?.GetMetadata<IRequestSizeLimitMetadata>()?.MaxRequestBodySize is { } limit
            && httpContext.Request.ContentLength > limit
            && metadata.GetMetadata<OverSizeLimitFieldErrorAttribute>() is { } fieldError
                ? new ApiFieldError(fieldError.Field, fieldError.Code)
                : null;
    }

    // The Customer's routes carry a secret token in the path, so nothing under /api/public may be cached, indexed or leaked through a
    // Referer header. A middleware at the start of the pipeline, because the redirect, the rate limiter and the exception handler answer before any controller runs.
    private static WebApplication UsePublicResponseHeaders(this WebApplication app)
    {
        app.Use(async (context, next) =>
        {
            if (context.Request.Path.StartsWithSegments("/api/public", StringComparison.OrdinalIgnoreCase))
            {
                context.Response.OnStarting(() =>
                {
                    var headers = context.Response.Headers;
                    headers.CacheControl = "no-store";
                    headers["X-Robots-Tag"] = "noindex";
                    headers["Referrer-Policy"] = "no-referrer";
                    return Task.CompletedTask;
                });
            }

            await next(context);
        });

        return app;
    }

    public static WebApplication UsePresentation(this WebApplication app)
    {
        // First, so HSTS, HTTPS redirection and the rate limiter see the client, not the ingress.
        app.UseForwardedHeaders();

        // Before everything that can answer (HTTPS redirect, CORS, the exception handler, the rate limiter), so every answer under /api/public carries the headers.
        app.UsePublicResponseHeaders();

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
        app.MapRealtime();
        return app;
    }
}