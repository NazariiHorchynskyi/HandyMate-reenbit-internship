using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

using ServiceProvider.Application.Providers;
using ServiceProvider.Infrastructure.Storage;

namespace ServiceProvider.Infrastructure.Tests.Storage;

public sealed class StorageOptionsValidatorTests
{
    private const string ConnectionString = "UseDevelopmentStorage=true";

    [Fact]
    public void An_https_endpoint_alone_is_valid()
    {
        Assert.True(Validate(new StorageOptions { BlobEndpoint = "https://acct.blob.core.windows.net/" }).Succeeded);
    }

    [Fact]
    public void A_connection_string_alone_is_valid()
    {
        Assert.True(Validate(new StorageOptions { ConnectionString = ConnectionString }).Succeeded);
    }

    [Fact]
    public void A_connection_string_with_a_public_address_is_valid()
    {
        var options = new StorageOptions { ConnectionString = ConnectionString, PublicBlobEndpoint = "http://localhost:10000/devstoreaccount1" };

        Assert.True(Validate(options).Succeeded);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Neither_an_endpoint_nor_a_connection_string_fails_and_names_both_keys(string? empty)
    {
        var result = Validate(new StorageOptions { BlobEndpoint = empty, ConnectionString = empty });

        Assert.False(result.Succeeded);
        Assert.Contains("Storage__BlobEndpoint is not set", result.FailureMessage, StringComparison.Ordinal);
        Assert.Contains("Storage__ConnectionString", result.FailureMessage, StringComparison.Ordinal);
    }

    [Fact]
    public void Both_an_endpoint_and_a_connection_string_fail()
    {
        var result = Validate(new StorageOptions { BlobEndpoint = "https://acct.blob.core.windows.net/", ConnectionString = ConnectionString });

        Assert.False(result.Succeeded);
        Assert.Contains("only one", result.FailureMessage, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("acct.blob.core.windows.net")]
    [InlineData("http://acct.blob.core.windows.net/")]
    [InlineData("ftp://acct.blob.core.windows.net/")]
    [InlineData("https://acct.blob.core.windows.net/?sv=1")]
    [InlineData("https://user:secret@acct.blob.core.windows.net/")]
    public void An_endpoint_that_is_not_a_plain_https_address_fails(string endpoint)
    {
        var result = Validate(new StorageOptions { BlobEndpoint = endpoint });

        Assert.False(result.Succeeded);
        Assert.Contains("https", result.FailureMessage, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("localhost:10000")]
    [InlineData("ftp://localhost:10000/devstoreaccount1")]
    [InlineData("http://localhost:10000/devstoreaccount1?sv=1")]
    public void A_public_address_that_is_not_an_http_address_fails(string publicEndpoint)
    {
        var result = Validate(new StorageOptions { ConnectionString = ConnectionString, PublicBlobEndpoint = publicEndpoint });

        Assert.False(result.Succeeded);
        Assert.Contains("PublicBlobEndpoint", result.FailureMessage, StringComparison.Ordinal);
    }

    [Fact]
    public void A_public_address_without_a_connection_string_fails()
    {
        var result = Validate(new StorageOptions
        {
            BlobEndpoint = "https://acct.blob.core.windows.net/",
            PublicBlobEndpoint = "http://localhost:10000/devstoreaccount1",
        });

        Assert.False(result.Succeeded);
        Assert.Contains("only with Storage__ConnectionString", result.FailureMessage, StringComparison.Ordinal);
    }

    [Fact]
    public void Every_problem_is_reported_at_once()
    {
        var result = Validate(new StorageOptions { BlobEndpoint = "nope", PublicBlobEndpoint = "also nope" });

        Assert.Equal(2, result.Failures!.Count());
    }

    [Fact]
    public void Null_options_throw()
    {
        Assert.Throws<ArgumentNullException>(() => new StorageOptionsValidator().Validate(null, null!));
    }

    [Fact]
    public void AddInfrastructure_registers_the_file_storage_and_binds_the_Storage_section()
    {
        using var services = InfrastructureServices.Build(new Dictionary<string, string?>
        {
            ["Storage:PublicBlobEndpoint"] = "http://localhost:10000/devstoreaccount1",
        });

        Assert.IsType<BlobFileStorage>(services.GetRequiredService<IFileStorage>());
        var options = services.GetRequiredService<IOptions<StorageOptions>>().Value;
        Assert.Equal(ConnectionString, options.ConnectionString);
        Assert.Equal("http://localhost:10000/devstoreaccount1", options.PublicBlobEndpoint);
        Assert.Same(services.GetRequiredService<IFileStorage>(), services.GetRequiredService<IFileStorage>());
    }

    [Fact]
    public void AddInfrastructure_without_storage_settings_fails_when_the_settings_are_read()
    {
        using var services = InfrastructureServices.Build(new Dictionary<string, string?> { ["Storage:ConnectionString"] = null });

        Assert.Throws<OptionsValidationException>(() => services.GetRequiredService<IOptions<StorageOptions>>().Value);
    }

    private static ValidateOptionsResult Validate(StorageOptions options) =>
        new StorageOptionsValidator().Validate(name: null, options);
}