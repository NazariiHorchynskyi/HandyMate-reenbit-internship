using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;

namespace ServiceProvider.Api.Tests.TestSupport;

/// <summary>Hosts the API in memory. Without a real database the connection string points at a closed port, so every database call fails fast.</summary>
internal sealed class ApiFactory(string environment = "Production", string? connectionString = null)
    : WebApplicationFactory<Program>
{
    public const string UnreachableConnectionString = "Server=127.0.0.1,1;Database=none;User Id=none;Password=none;Encrypt=False;Connect Timeout=1";

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment(environment);
        builder.ConfigureAppConfiguration((_, configuration) => configuration.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["ConnectionStrings:Default"] = connectionString ?? UnreachableConnectionString,
        }));
    }
}