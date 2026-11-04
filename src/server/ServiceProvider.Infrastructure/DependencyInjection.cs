using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Application.Status;
using ServiceProvider.Infrastructure.Health;
using ServiceProvider.Infrastructure.Persistence;

namespace ServiceProvider.Infrastructure;

public static class DependencyInjection
{
    private const string ConnectionStringName = "Default";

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

        return services;
    }
}