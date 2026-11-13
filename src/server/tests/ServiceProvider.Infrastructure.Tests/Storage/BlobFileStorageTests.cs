using System.Web;

using Microsoft.Extensions.Options;

using ServiceProvider.Application.Providers;
using ServiceProvider.Infrastructure.Storage;
using ServiceProvider.Infrastructure.Tests;

namespace ServiceProvider.Infrastructure.Tests.Storage;

/// <summary>
/// Read links signed with an account key, as used locally (Azurite). Nothing connects: signing is local. The Azure path
/// (managed identity and a user delegation key) needs a real account and is checked by one real upload on staging.
/// </summary>
public sealed class BlobFileStorageTests
{
    private static readonly DateTimeOffset Now = new(2026, 11, 12, 12, 0, 0, TimeSpan.Zero);

    // A made-up key (any base64 value signs): the account name and the paths are those of Azurite.
    private const string FakeKey = "dGVzdC1hY2NvdW50LWtleS1ub3QtYS1zZWNyZXQ=";

    private const string ExplicitConnectionString =
        $"DefaultEndpointsProtocol=http;AccountName=devstoreaccount1;AccountKey={FakeKey};BlobEndpoint=http://azurite:10000/devstoreaccount1;";

    [Fact]
    public async Task A_link_is_read_only_starts_5_minutes_ago_and_ends_15_minutes_from_now()
    {
        var url = await Storage(ExplicitConnectionString).GetReadUrlAsync("logos", "provider/logo.png", CancellationToken.None);

        var query = HttpUtility.ParseQueryString(new Uri(url).Query);
        Assert.Equal("r", query["sp"]);
        Assert.Equal("b", query["sr"]);
        Assert.Equal(Now.AddMinutes(-5), DateTimeOffset.Parse(query["st"]!, System.Globalization.CultureInfo.InvariantCulture));
        Assert.Equal(Now.AddMinutes(15), DateTimeOffset.Parse(query["se"]!, System.Globalization.CultureInfo.InvariantCulture));
        Assert.False(string.IsNullOrEmpty(query["sig"]));
        Assert.False(string.IsNullOrEmpty(query["sv"]));
    }

    [Fact]
    public async Task Without_a_public_address_the_link_starts_with_the_address_of_the_connection_string()
    {
        var url = await Storage(ExplicitConnectionString).GetReadUrlAsync("logos", "provider/logo.png", CancellationToken.None);

        Assert.StartsWith("http://azurite:10000/devstoreaccount1/logos/provider/logo.png?", url, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("http://localhost:10000/devstoreaccount1")]
    [InlineData("http://localhost:10000/devstoreaccount1/")]
    public async Task With_a_public_address_the_link_starts_with_it_and_keeps_the_rest_and_the_signature(string publicEndpoint)
    {
        var internalUrl = await Storage(ExplicitConnectionString).GetReadUrlAsync("logos", "provider/logo.png", CancellationToken.None);
        var publicUrl = await Storage(ExplicitConnectionString, publicEndpoint).GetReadUrlAsync("logos", "provider/logo.png", CancellationToken.None);

        Assert.StartsWith("http://localhost:10000/devstoreaccount1/logos/provider/logo.png?", publicUrl, StringComparison.Ordinal);
        // The signature covers the account, container and blob, not the host: the same query for both.
        Assert.Equal(new Uri(internalUrl).Query, new Uri(publicUrl).Query);
    }

    [Fact]
    public async Task A_local_development_account_gets_a_link_on_127_0_0_1_or_on_the_public_address()
    {
        var plain = await Storage("UseDevelopmentStorage=true").GetReadUrlAsync("logos", "a/b.png", CancellationToken.None);
        var viaLocalhost = await Storage("UseDevelopmentStorage=true", "http://localhost:10000/devstoreaccount1")
            .GetReadUrlAsync("logos", "a/b.png", CancellationToken.None);

        Assert.StartsWith("http://127.0.0.1:10000/devstoreaccount1/logos/a/b.png?", plain, StringComparison.Ordinal);
        Assert.StartsWith("http://localhost:10000/devstoreaccount1/logos/a/b.png?", viaLocalhost, StringComparison.Ordinal);
    }

    [Fact]
    public async Task The_compose_connection_string_with_a_proxy_host_signs_for_the_azurite_container()
    {
        var url = await Storage("UseDevelopmentStorage=true;DevelopmentStorageProxyUri=http://azurite", "http://localhost:10000/devstoreaccount1")
            .GetReadUrlAsync("logos", "a/b.png", CancellationToken.None);

        Assert.StartsWith("http://localhost:10000/devstoreaccount1/logos/a/b.png?", url, StringComparison.Ordinal);
    }

    [Fact]
    public async Task The_compose_connection_string_without_a_public_address_signs_for_the_azurite_host()
    {
        var url = await Storage("UseDevelopmentStorage=true;DevelopmentStorageProxyUri=http://azurite")
            .GetReadUrlAsync("logos", "a/b.png", CancellationToken.None);

        Assert.StartsWith("http://azurite:10000/devstoreaccount1/logos/a/b.png?", url, StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_link_is_made_for_each_blob_and_two_blobs_differ_in_their_signature()
    {
        var storage = Storage(ExplicitConnectionString);

        var first = await storage.GetReadUrlAsync("logos", "a/1.png", CancellationToken.None);
        var second = await storage.GetReadUrlAsync("logos", "a/2.png", CancellationToken.None);

        Assert.NotEqual(HttpUtility.ParseQueryString(new Uri(first).Query)["sig"], HttpUtility.ParseQueryString(new Uri(second).Query)["sig"]);
    }

    [Fact]
    public void An_endpoint_without_a_connection_string_makes_the_managed_identity_client_without_connecting()
    {
        using var storage = new BlobFileStorage(
            Options.Create(new StorageOptions { BlobEndpoint = "https://acct.blob.core.windows.net/" }),
            new FixedTimeProvider(Now));

        Assert.NotNull(storage);
    }

    private static BlobFileStorage Storage(string connectionString, string? publicEndpoint = null) =>
        new(
            Options.Create(new StorageOptions { ConnectionString = connectionString, PublicBlobEndpoint = publicEndpoint }),
            new FixedTimeProvider(Now));
}