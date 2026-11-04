using System.Reflection;

using Azure.Communication.Email;

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

using ServiceProvider.Application.Email;
using ServiceProvider.Application.Status;
using ServiceProvider.Infrastructure.Email;
using ServiceProvider.Infrastructure.Health;
using ServiceProvider.Infrastructure.Persistence;

namespace ServiceProvider.Infrastructure;

public static class DependencyInjection
{
    private const string ConnectionStringName = "Default";

    private const string OpenApiGeneratorAssemblyName = "GetDocument.Insider";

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

        AddEmail(services, configuration);

        return services;
    }

    private static void AddEmail(IServiceCollection services, IConfiguration configuration)
    {
        services.AddSingleton<IValidateOptions<EmailOptions>, EmailOptionsValidator>();
        var emailOptions = services.AddOptions<EmailOptions>()
            .Bind(configuration.GetSection(EmailOptions.SectionName));

        // The build writes openapi.json by starting the app (as GetDocument.Insider) in Production without appsettings,
        // where this check would fail the build. The settings are still validated on first use.
        if (Assembly.GetEntryAssembly()?.GetName().Name != OpenApiGeneratorAssemblyName)
        {
            emailOptions.ValidateOnStart();
        }

        services.AddSingleton<IEmailSender>(provider =>
        {
            var options = provider.GetRequiredService<IOptions<EmailOptions>>();
            return options.Value.Provider switch
            {
                EmailProvider.Smtp => ActivatorUtilities.CreateInstance<SmtpEmailSender>(provider),
                EmailProvider.AzureCommunicationServices => ActivatorUtilities.CreateInstance<AcsEmailSender>(
                    provider, new EmailClient(options.Value.AcsConnectionString)),
                _ => throw new InvalidOperationException($"Unknown email provider '{options.Value.Provider}'."),
            };
        });
    }
}