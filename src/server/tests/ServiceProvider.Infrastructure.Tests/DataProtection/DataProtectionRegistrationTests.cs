using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.DataProtection.KeyManagement;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;

using NSubstitute;

using ServiceProvider.Infrastructure.DataProtection;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.DataProtection;

/// <summary>
/// The Data Protection key ring as registered by AddInfrastructure: in the database, one application name,
/// wrapped with a Key Vault key only when one is configured (1.3-T8).
/// </summary>
public sealed class DataProtectionRegistrationTests
{
    private const string KeyUriSetting = "DataProtection:KeyVaultKeyUri";
    private const string KeyUri = "https://kv-test.vault.azure.net/keys/data-protection";

    [Fact]
    public void The_application_name_is_one_constant_whatever_the_environment_or_content_root()
    {
        var names = new[] { ("Development", "/app"), ("Production", "/home/site/wwwroot"), ("Staging", "C:\\somewhere") }
            .Select(host => ApplicationDiscriminator(host.Item1, host.Item2))
            .Distinct()
            .ToArray();

        Assert.Equal(DataProtectionSettings.ApplicationName, Assert.Single(names));
    }

    [Fact]
    public void The_keys_are_stored_in_the_database()
    {
        using var services = InfrastructureServices.Build();

        var options = services.GetRequiredService<IOptions<KeyManagementOptions>>().Value;

        Assert.NotNull(options.XmlRepository);
        Assert.Contains("EntityFrameworkCoreXmlRepository", options.XmlRepository.GetType().Name, StringComparison.Ordinal);
    }

    [Fact]
    public void Without_a_key_vault_key_the_keys_are_not_wrapped()
    {
        using var services = InfrastructureServices.Build();

        var options = services.GetRequiredService<IOptions<KeyManagementOptions>>().Value;

        Assert.Null(options.XmlEncryptor);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void An_empty_key_vault_key_setting_means_not_wrapped(string? value)
    {
        using var services = InfrastructureServices.Build(new Dictionary<string, string?> { [KeyUriSetting] = value });

        var options = services.GetRequiredService<IOptions<KeyManagementOptions>>().Value;

        Assert.Null(options.XmlEncryptor);
    }

    [Fact]
    public void With_a_key_vault_key_the_keys_are_wrapped_with_it()
    {
        using var services = InfrastructureServices.Build(new Dictionary<string, string?> { [KeyUriSetting] = KeyUri });

        var options = services.GetRequiredService<IOptions<KeyManagementOptions>>().Value;

        Assert.NotNull(options.XmlEncryptor);
        Assert.Contains("KeyVault", options.XmlEncryptor.GetType().Name, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("not a uri")]
    [InlineData("http://kv-test.vault.azure.net/keys/data-protection")]
    [InlineData("/keys/data-protection")]
    public void A_key_vault_key_setting_that_is_not_an_https_uri_stops_the_start(string value)
    {
        var exception = Assert.Throws<InvalidOperationException>(
            () => InfrastructureServices.Build(new Dictionary<string, string?> { [KeyUriSetting] = value }));

        Assert.Contains("DataProtection__KeyVaultKeyUri", exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_value_protected_by_one_service_provider_is_read_by_a_second_one_on_the_same_database()
    {
        // Stands for a restart, a new container or a second API instance.
        using var first = await BuildWithRealKeyRingAsync();
        using var second = await BuildWithRealKeyRingAsync();

        var protectedValue = first.GetRequiredService<IDataProtectionProvider>().CreateProtector("test-purpose").Protect("secret");
        var unprotected = second.GetRequiredService<IDataProtectionProvider>().CreateProtector("test-purpose").Unprotect(protectedValue);

        Assert.Equal("secret", unprotected);
        await using var scope = first.CreateAsyncScope();
        var keys = await scope.ServiceProvider.GetRequiredService<AppDbContext>().DataProtectionKeys.CountAsync();
        Assert.True(keys >= 1);
    }

    private static string? ApplicationDiscriminator(string environmentName, string contentRoot)
    {
        using var services = InfrastructureServices.Build(configureServices: services =>
        {
            var environment = Substitute.For<IHostEnvironment>();
            environment.EnvironmentName.Returns(environmentName);
            environment.ContentRootPath.Returns(contentRoot);
            environment.ApplicationName.Returns("Whatever." + environmentName);
            services.AddSingleton(environment);
        });

        return services.GetRequiredService<IOptions<DataProtectionOptions>>().Value.ApplicationDiscriminator;
    }

    // Unlike InfrastructureServices.Build, keeps the registered key ring (the database) instead of an in-memory one.
    private static async Task<Microsoft.Extensions.DependencyInjection.ServiceProvider> BuildWithRealKeyRingAsync()
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:Default"] = await SqlServerTestDatabase.GetConnectionStringAsync(),
                ["Jwt:SigningKey"] = InfrastructureServices.TestSigningKey,
                ["Client:BaseUrl"] = "https://app.example.com",
            })
            .Build();

        return new ServiceCollection()
            .AddLogging()
            .AddInfrastructure(configuration)
            .BuildServiceProvider(validateScopes: true);
    }
}