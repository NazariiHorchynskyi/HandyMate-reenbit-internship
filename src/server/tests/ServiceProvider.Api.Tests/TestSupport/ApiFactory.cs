using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace ServiceProvider.Api.Tests.TestSupport;

/// <summary>Hosts the API in memory. Without a real database the connection string points at a closed port, so every database call fails fast.</summary>
/// <param name="settings">Extra configuration values for one test, e.g. a lower rate limit.</param>
/// <param name="configureServices">Service changes for one test, applied after the API's own registrations.</param>
internal sealed class ApiFactory(
    string environment = "Production",
    string? connectionString = null,
    IReadOnlyDictionary<string, string?>? settings = null,
    Action<IServiceCollection>? configureServices = null)
    : WebApplicationFactory<Program>
{
    public const string TestSigningKey = "test-only-jwt-signing-key-at-least-32-bytes";

    public const string UnreachableConnectionString = "Server=127.0.0.1,1;Database=none;User Id=none;Password=none;Encrypt=False;Connect Timeout=1";

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment(environment);
        builder.ConfigureAppConfiguration((_, configuration) => configuration
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:Default"] = connectionString ?? UnreachableConnectionString,
                // Test-only key (at least 32 bytes); the API does not start without one.
                ["Jwt:SigningKey"] = TestSigningKey,
            })
            .AddInMemoryCollection(settings ?? new Dictionary<string, string?>()));

        if (configureServices is not null)
        {
            builder.ConfigureTestServices(configureServices);
        }
    }
}