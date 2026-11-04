using System.Reflection;

using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Options;

using ServiceProvider.Application.Auth;
using ServiceProvider.Application.Status;
using ServiceProvider.Infrastructure.Auth;
using ServiceProvider.Infrastructure.Health;
using ServiceProvider.Infrastructure.Identity;
using ServiceProvider.Infrastructure.Persistence;

namespace ServiceProvider.Infrastructure;

public static class DependencyInjection
{
    private const string ConnectionStringName = "Default";

    // The entry assembly of dotnet-getdocument, which runs the app at build time to write openapi.json.
    private static bool IsBuildTimeDocumentGeneration =>
        Assembly.GetEntryAssembly()?.GetName().Name == "GetDocument.Insider";

    /// <summary>Registers persistence, email and other external-service implementations of Application ports.</summary>
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        // The connection string is read when the first DbContext is created, not at startup,
        // so the API still starts without a database (it fails on the first database call instead).
        // Migrations are applied only by the migrator service, never here or in Program.cs.
        services.AddDbContext<AppDbContext>(options => options.UseSqlServer(
            configuration.GetConnectionString(ConnectionStringName)
            ?? throw new InvalidOperationException(
                $"Connection string '{ConnectionStringName}' is not configured. Set ConnectionStrings__{ConnectionStringName}.")));
        services.AddScoped<IDatabaseStatus, DatabaseStatus>();
        services.AddHealthChecks()
            .AddCheck<DatabaseReadyHealthCheck>(DatabaseReadyHealthCheck.Name, tags: [HealthCheckTags.Ready]);

        // Users only (UserManager, password hashing and validation); no cookies or roles: the API issues JWTs.
        services
            .AddIdentityCore<ApplicationUser>(IdentityOptionsSetup.Configure)
            .AddEntityFrameworkStores<AppDbContext>();
        services.AddScoped<IAccountService, AccountService>();

        // Validated when the host starts: a missing or short signing key stops the API instead of failing later.
        // Not during build-time openapi.json generation: it starts the host without secrets and issues no tokens
        // (the key is still validated on first use).
        var jwtOptions = services.AddOptions<JwtSettings>()
            .Bind(configuration.GetSection(JwtSettings.SectionName));
        if (!IsBuildTimeDocumentGeneration)
        {
            jwtOptions.ValidateOnStart();
        }

        services.AddSingleton<IValidateOptions<JwtSettings>, JwtSettingsValidator>();
        services.AddSingleton<ITokenService, JwtTokenService>();

        // Incoming access tokens are validated with the same settings they are issued with.
        // Which endpoints require a token is decided by the Api (authorization policies).
        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer();
        services.ConfigureOptions<JwtBearerOptionsSetup>();

        // The real clock; tests replace it to control "now".
        services.TryAddSingleton(TimeProvider.System);

        return services;
    }
}