using Microsoft.AspNetCore.DataProtection;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace ServiceProvider.Infrastructure.Tests;

/// <summary>Builds the Infrastructure services the same way the API does, without a running database.</summary>
internal static class InfrastructureServices
{
    // Nothing connects in these tests: building the EF model and validating passwords need no database.
    private const string PlaceholderConnectionString = "Host=localhost;Database=unused;Username=unused";

    /// <summary>Test-only key, 32+ characters.</summary>
    public const string TestSigningKey = "test-only-signing-key-0123456789abcdef";

    /// <param name="overrides">Configuration values to change or remove (null value) for one test.</param>
    public static Microsoft.Extensions.DependencyInjection.ServiceProvider Build(
        IReadOnlyDictionary<string, string?>? overrides = null,
        Action<IServiceCollection>? configureServices = null)
    {
        var values = new Dictionary<string, string?>
        {
            ["ConnectionStrings:Default"] = PlaceholderConnectionString,
            ["Jwt:SigningKey"] = TestSigningKey,
            ["Client:BaseUrl"] = "https://app.example.com",
            // Azurite's development account; nothing connects in these tests.
            ["Storage:ConnectionString"] = "UseDevelopmentStorage=true",
        };

        foreach (var (key, value) in overrides ?? new Dictionary<string, string?>())
        {
            values[key] = value;
        }

        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(values)
            .Build();

        var services = new ServiceCollection().AddInfrastructure(configuration);

        // Keys in memory: tests must not write a key ring to the disk of the machine they run on.
        services.AddSingleton<IDataProtectionProvider>(new EphemeralDataProtectionProvider());
        configureServices?.Invoke(services);

        return services.BuildServiceProvider(validateScopes: true);
    }
}