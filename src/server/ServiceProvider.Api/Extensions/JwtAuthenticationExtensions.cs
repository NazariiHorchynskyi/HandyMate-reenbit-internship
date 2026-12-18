using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.DependencyInjection.Extensions;

using ServiceProvider.Api.Auth;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Auth.Sessions;
using ServiceProvider.Application.Providers;

namespace ServiceProvider.Api.Extensions;

internal static class JwtAuthenticationExtensions
{
    private const string HubsPath = "/hubs";
    private const string AccessTokenQueryKey = "access_token";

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
                // A browser's WebSocket cannot send a header, so the hubs (Story 6.7, live updates T1) take the access token from
                // the query, and only the hubs: an API route still needs the header. The token is then checked as any other.
                OnMessageReceived = context =>
                {
                    if (string.IsNullOrEmpty(context.Token)
                        && context.HttpContext.Request.Path.StartsWithSegments(HubsPath, StringComparison.OrdinalIgnoreCase)
                        && context.Request.Query.TryGetValue(AccessTokenQueryKey, out var token)
                        && !string.IsNullOrEmpty(token))
                    {
                        context.Token = token.ToString();
                    }

                    return Task.CompletedTask;
                },
                // A correctly signed token without a valid provider_id is an invalid
                // token. Fails before any controller runs, so ICurrentProvider can trust the claim; the client
                // recovers like from an expired token (refresh issues a correct one).
                OnTokenValidated = async context =>
                {
                    if (context.Principal is not { } user || HttpCurrentProvider.ReadProviderId(user) is null)
                    {
                        // The challenge below then answers 401 auth.unauthorized with error="invalid_token".
                        context.Fail("The access token has no valid provider_id claim.");
                        return;
                    }

                    // A token from before the sid claim ends here too: the client refreshes once and goes on.
                    if (!UserClaims.TryGetUserId(user, out var userId) || !UserClaims.TryGetSessionId(user, out var sessionId))
                    {
                        context.Fail("The access token has no valid sub or sid claim.");
                        return;
                    }

                    // A password reset or change and a sign-out revoke the session: its access token stops at once, not
                    // when it expires (BUG-025). A database error is thrown on, so it answers 500: the server is at
                    // fault, and a 401 would blame a token that may be fine and make the client refresh for nothing.
                    // Not cancelled with the request: the handler logs a cancelled query as an error, and a phone that
                    // drops its connection is not one. The query is one short index lookup.
                    var sessions = context.HttpContext.RequestServices.GetRequiredService<IRefreshTokenStore>();
                    if (!await sessions.IsSessionActiveAsync(userId, sessionId, CancellationToken.None))
                    {
                        context.Fail("The session of the access token is revoked.");
                    }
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