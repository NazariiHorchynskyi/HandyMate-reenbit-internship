using System.Globalization;
using System.Threading.RateLimiting;

using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.HttpsPolicy;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Options;
using Microsoft.OpenApi;

using ServiceProvider.Api.Auth;
using ServiceProvider.Api.Configuration;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Status;
using ServiceProvider.Infrastructure.Health;

using IPNetwork = System.Net.IPNetwork;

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
        });
        services.AddControllers()
            .ConfigureApiBehaviorOptions(options =>
            {
                // Keep plain 404s empty; error bodies come only from ApiProblems and ApiExceptionHandler.
                options.SuppressMapClientErrors = true;

                // [ApiController] answers an unreadable body (bad JSON, wrong types) with 400 before the action runs.
                // Return our format with a code instead of the default ValidationProblemDetails: its messages
                // come from the JSON parser and are not stable codes the client could map to text.
                options.InvalidModelStateResponseFactory = _ => ApiProblems.ToResult(ApiProblems.ValidationFailed());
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

        AddForwardedHeaders(services, configuration);
        AddJwtAuthentication(services);
        AddRateLimiting(services, configuration);
        return services;
    }

    private static void AddForwardedHeaders(IServiceCollection services, IConfiguration configuration)
    {
        services.AddOptions<ForwardedHeadersSettings>()
            .Bind(configuration.GetSection(ForwardedHeadersSettings.SectionName))
            .Validate(
                // An empty entry (a variable set to nothing) means "no network", not an error.
                settings => settings.KnownNetworks.All(network => string.IsNullOrWhiteSpace(network) || IPNetwork.TryParse(network, out _)),
                $"{ForwardedHeadersSettings.SectionName}:KnownNetworks must hold networks in CIDR form, for example 100.100.0.0/16.")
            .ValidateOnStart();

        services.AddOptions<ForwardedHeadersOptions>().Configure<IOptions<ForwardedHeadersSettings>>((options, settings) =>
        {
            options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;

            // Only the address the trusted network added last is used: a client cannot put a fake one first.
            options.ForwardLimit = 1;

            // Without a configured network only loopback is trusted (the default), so the headers are ignored from anywhere else.
            foreach (var network in settings.Value.KnownNetworks.Where(network => !string.IsNullOrWhiteSpace(network)))
            {
                options.KnownIPNetworks.Add(IPNetwork.Parse(network));
            }
        });
    }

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
        MapHealthEndpoints(app);
        return app;
    }

    private static void AddJwtAuthentication(IServiceCollection services)
    {
        // Incoming access tokens are validated with the same settings (JwtSettings) they are issued with.
        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer();
        services.ConfigureOptions<JwtBearerOptionsSetup>();

        // The current Provider comes from the access token. Replaces Infrastructure's fail-closed NoCurrentProvider,
        // whatever order the layers are registered in.
        services.AddHttpContextAccessor();
        services.Replace(ServiceDescriptor.Scoped<ICurrentProvider, HttpCurrentProvider>());

        // Protected by default: an endpoint without [AllowAnonymous] (or .AllowAnonymous()) needs a valid access token,
        // so a new endpoint cannot be left open by mistake.
        services.AddAuthorizationBuilder()
            .SetFallbackPolicy(new AuthorizationPolicyBuilder(JwtBearerDefaults.AuthenticationScheme)
                .RequireAuthenticatedUser()
                .Build());

        // A missing or invalid token gets our error body with a stable code, not an empty 401.
        services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme).Configure(options =>
            options.Events = new JwtBearerEvents
            {
                // A correctly signed token without a valid provider_id is an invalid
                // token. Fails before any controller runs, so ICurrentProvider can trust the claim; the client
                // recovers like from an expired token (refresh issues a correct one).
                OnTokenValidated = context =>
                {
                    if (HttpCurrentProvider.ReadProviderId(context.Principal) is null)
                    {
                        // The challenge below then answers 401 auth.unauthorized with error="invalid_token".
                        context.Fail("The access token has no valid provider_id claim.");
                    }

                    return Task.CompletedTask;
                },
                OnChallenge = async context =>
                {
                    // Replaces the default challenge, which writes only the header.
                    context.HandleResponse();

                    var response = context.Response;
                    // RFC 6750: say "invalid_token" when a token was sent but rejected; no details about why.
                    response.Headers.WWWAuthenticate = context.AuthenticateFailure is null
                        ? JwtBearerDefaults.AuthenticationScheme
                        : $"{JwtBearerDefaults.AuthenticationScheme} error=\"invalid_token\"";

                    var problem = ApiProblems.Unauthorized();
                    response.StatusCode = problem.Status;
                    await response.WriteAsJsonAsync(problem, options: null, ApiProblems.ContentType, context.HttpContext.RequestAborted);
                },
            });
    }

    private static void AddRateLimiting(IServiceCollection services, IConfiguration configuration)
    {
        AddIpLimitOptions<SignUpRateLimitSettings>(services, configuration, SignUpRateLimitSettings.SectionName);
        AddIpLimitOptions<SignInRateLimitSettings>(services, configuration, SignInRateLimitSettings.SectionName);
        AddIpLimitOptions<ResendConfirmationRateLimitSettings>(services, configuration, ResendConfirmationRateLimitSettings.SectionName);
        AddIpLimitOptions<ConfirmEmailRateLimitSettings>(services, configuration, ConfirmEmailRateLimitSettings.SectionName);

        // In memory, per API instance: enough for one App Service instance. Behind a proxy the client IP needs
        // forwarded headers from the known ingress network (ForwardedHeadersSettings, UseForwardedHeaders), or all clients share one partition.
        services.AddRateLimiter(options =>
        {
            // /api/auth/refresh has no limit: its token cannot be guessed (Design Note 1.3-T2, decision 5).
            AddIpPolicy<SignUpRateLimitSettings>(options, SignUpRateLimitSettings.PolicyName);
            AddIpPolicy<SignInRateLimitSettings>(options, SignInRateLimitSettings.PolicyName);
            AddIpPolicy<ResendConfirmationRateLimitSettings>(options, ResendConfirmationRateLimitSettings.PolicyName);
            AddIpPolicy<ConfirmEmailRateLimitSettings>(options, ConfirmEmailRateLimitSettings.PolicyName);

            options.OnRejected = async (context, cancellationToken) =>
            {
                var response = context.HttpContext.Response;
                if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
                {
                    response.Headers.RetryAfter = ((int)Math.Ceiling(retryAfter.TotalSeconds)).ToString(CultureInfo.InvariantCulture);
                }

                var problem = ApiProblems.TooManyRequests();
                response.StatusCode = problem.Status;
                await response.WriteAsJsonAsync(problem, options: null, ApiProblems.ContentType, cancellationToken);
            };
        });
    }

    private static void AddIpLimitOptions<TSettings>(IServiceCollection services, IConfiguration configuration, string sectionName)
        where TSettings : class, IIpRateLimitSettings
    {
        services.AddOptions<TSettings>()
            .Bind(configuration.GetSection(sectionName))
            .Validate(settings => settings.PermitLimit > 0 && settings.Window > TimeSpan.Zero,
                $"{sectionName}: PermitLimit and Window must be greater than zero.")
            .ValidateOnStart();
    }

    // Each policy keeps its own counters, so a client that used up one limit can still call the other endpoints.
    private static void AddIpPolicy<TSettings>(RateLimiterOptions options, string policyName)
        where TSettings : class, IIpRateLimitSettings
    {
        options.AddPolicy(policyName, httpContext =>
        {
            var settings = httpContext.RequestServices.GetRequiredService<IOptions<TSettings>>().Value;
            var clientIp = httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";

            return RateLimitPartition.GetFixedWindowLimiter(clientIp, _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = settings.PermitLimit,
                Window = settings.Window,
                QueueLimit = 0,
            });
        });
    }

    private static void MapHealthEndpoints(WebApplication app)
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
    }
}