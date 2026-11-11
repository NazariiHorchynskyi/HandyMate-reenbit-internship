using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.DependencyInjection.Extensions;

using ServiceProvider.Api.Auth;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Providers;

namespace ServiceProvider.Api.Extensions;

internal static class JwtAuthenticationExtensions
{
    public static IServiceCollection AddJwtAuthentication(this IServiceCollection services)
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

        return services;
    }
}