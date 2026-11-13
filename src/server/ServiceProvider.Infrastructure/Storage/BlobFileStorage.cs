using Azure.Identity;
using Azure.Storage.Blobs;
using Azure.Storage.Blobs.Models;
using Azure.Storage.Sas;

using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

using ServiceProvider.Application.Providers;

namespace ServiceProvider.Infrastructure.Storage;

/// <summary>
/// <see cref="IFileStorage"/> on Azure Blob Storage. In Azure it signs in with the managed identity and signs read links
/// with a user delegation key (the account has no keys); locally it uses the account key of the connection string
/// (Azurite). Read links are read-only and short-lived (<see cref="LogoRules.ReadLinkLifetime"/>).
/// </summary>
internal sealed partial class BlobFileStorage : IFileStorage, IDisposable
{
    /// <summary>The event name is the key for alerts and metrics; do not rename it.</summary>
    public const string SignFailedEventName = "LogoReadLinkFailed";

    // A key is asked for this long, so one request serves many links; it is renewed while it still has the lifetime of a link left.
    private static readonly TimeSpan DelegationKeyLifetime = TimeSpan.FromHours(2);

    private readonly BlobServiceClient _serviceClient;
    private readonly TimeProvider _timeProvider;
    private readonly ILogger<BlobFileStorage> _logger;
    private readonly string? _publicBlobEndpoint;
    private readonly bool _usesAccountKey;
    private readonly SemaphoreSlim _keyLock = new(1, 1);
    private UserDelegationKey? _delegationKey;

    public BlobFileStorage(IOptions<StorageOptions> options, TimeProvider timeProvider, ILogger<BlobFileStorage> logger)
    {
        ArgumentNullException.ThrowIfNull(options);
        ArgumentNullException.ThrowIfNull(timeProvider);
        ArgumentNullException.ThrowIfNull(logger);

        var settings = options.Value;
        _timeProvider = timeProvider;
        _logger = logger;

        // Connection string locally; in Azure the endpoint and the managed identity (AZURE_CLIENT_ID). The validator checked the settings.
        if (string.IsNullOrWhiteSpace(settings.ConnectionString))
        {
            _serviceClient = new BlobServiceClient(new Uri(settings.BlobEndpoint!), new DefaultAzureCredential());
        }
        else
        {
            _serviceClient = new BlobServiceClient(settings.ConnectionString);
            _usesAccountKey = true;
            _publicBlobEndpoint = string.IsNullOrWhiteSpace(settings.PublicBlobEndpoint) ? null : settings.PublicBlobEndpoint;
        }
    }

    public async Task UploadAsync(string container, string blobName, Stream content, string contentType, CancellationToken cancellationToken)
    {
        var options = new BlobUploadOptions { HttpHeaders = new BlobHttpHeaders { ContentType = contentType } };
        await BlobOf(container, blobName).UploadAsync(content, options, cancellationToken);
    }

    public async Task DeleteAsync(string container, string blobName, CancellationToken cancellationToken) =>
        await BlobOf(container, blobName).DeleteIfExistsAsync(DeleteSnapshotsOption.IncludeSnapshots, cancellationToken: cancellationToken);

    public async Task<string?> GetReadUrlAsync(string container, string blobName, CancellationToken cancellationToken)
    {
        // A link that cannot be made (Entra or the storage is down, the delegation key is refused, no account key) must not fail
        // the answer that carries it: the data is saved or read, only the image is missing. The failure is logged, not cached:
        // the next call tries again. A caller that gave up still gets its cancellation.
        try
        {
            return await SignAsync(container, blobName, cancellationToken);
        }
        catch (Exception exception) when (!cancellationToken.IsCancellationRequested)
        {
            LogSignFailed(_logger, exception, container, blobName);
            return null;
        }
    }

    public void Dispose() => _keyLock.Dispose();

    [LoggerMessage(
        EventId = 2201,
        EventName = SignFailedEventName,
        Level = LogLevel.Warning,
        Message = "A read link for {Container}/{BlobName} could not be made; the answer goes on without it.")]
    private static partial void LogSignFailed(ILogger logger, Exception exception, string container, string blobName);

    private async Task<string> SignAsync(string container, string blobName, CancellationToken cancellationToken)
    {
        var blob = BlobOf(container, blobName);
        var now = _timeProvider.GetUtcNow();
        var sas = new BlobSasBuilder(BlobSasPermissions.Read, now + LogoRules.ReadLinkLifetime)
        {
            BlobContainerName = container,
            BlobName = blobName,
            Resource = "b",
            StartsOn = now - LogoRules.ReadLinkClockSkew,
        };

        Uri signed;
        if (_usesAccountKey)
        {
            signed = blob.GenerateSasUri(sas);
        }
        else
        {
            var key = await GetDelegationKeyAsync(now, cancellationToken);
            signed = new BlobUriBuilder(blob.Uri) { Sas = sas.ToSasQueryParameters(key, _serviceClient.AccountName) }.ToUri();
        }

        return ToPublicUrl(signed);
    }

    // With a public address (local use) the link starts with it instead of the account address of the connection string.
    // The signature covers the account, the container and the blob, not the host, so the rest stays as it is.
    private string ToPublicUrl(Uri signed)
    {
        if (_publicBlobEndpoint is null)
        {
            return signed.AbsoluteUri;
        }

        var accountAddress = _serviceClient.Uri.AbsoluteUri.TrimEnd('/');
        var rest = signed.AbsoluteUri[accountAddress.Length..];
        return _publicBlobEndpoint.TrimEnd('/') + rest;
    }

    private async Task<UserDelegationKey> GetDelegationKeyAsync(DateTimeOffset now, CancellationToken cancellationToken)
    {
        // The link must not outlive the key that signs it.
        if (_delegationKey is { } cached && cached.SignedExpiresOn > now + LogoRules.ReadLinkLifetime + TimeSpan.FromMinutes(1))
        {
            return cached;
        }

        await _keyLock.WaitAsync(cancellationToken);
        try
        {
            if (_delegationKey is { } renewed && renewed.SignedExpiresOn > now + LogoRules.ReadLinkLifetime + TimeSpan.FromMinutes(1))
            {
                return renewed;
            }

            var response = await _serviceClient.GetUserDelegationKeyAsync(
                now - LogoRules.ReadLinkClockSkew,
                now + DelegationKeyLifetime,
                cancellationToken);
            _delegationKey = response.Value;
            return _delegationKey;
        }
        finally
        {
            _keyLock.Release();
        }
    }

    private BlobClient BlobOf(string container, string blobName) =>
        _serviceClient.GetBlobContainerClient(container).GetBlobClient(blobName);
}