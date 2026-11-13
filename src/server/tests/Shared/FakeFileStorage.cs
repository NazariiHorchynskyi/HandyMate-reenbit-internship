using System.Collections.Concurrent;

using ServiceProvider.Application.Providers;

namespace ServiceProvider.Tests.Shared;

/// <summary>
/// An in-memory <see cref="IFileStorage"/> for tests: no Azure, no Azurite. It keeps the blobs, records the deletes and
/// can fail on demand. Linked into Application.Tests, Infrastructure.Tests and Api.Tests from src/server/tests/Shared.
/// </summary>
internal sealed class FakeFileStorage : IFileStorage
{
    private readonly ConcurrentDictionary<string, StoredBlob> _blobs = new(StringComparer.Ordinal);
    private readonly ConcurrentQueue<string> _deleted = new();

    /// <summary>The links start with this, so a test can tell them from a real one.</summary>
    public const string LinkPrefix = "https://files.example.test/";

    /// <summary>When set, <see cref="UploadAsync"/> throws it and stores nothing.</summary>
    public Exception? UploadFailure { get; set; }

    /// <summary>When set, <see cref="DeleteAsync"/> throws it and deletes nothing.</summary>
    public Exception? DeleteFailure { get; set; }

    /// <summary>When true, <see cref="GetReadUrlAsync"/> returns null, as when the link could not be signed.</summary>
    public bool ReadUrlUnavailable { get; set; }

    /// <summary>Runs after a blob is stored, e.g. to let another save get in between an upload and the save of the profile.</summary>
    public Func<Task>? AfterUpload { get; set; }

    /// <summary>Every blob now stored, as <c>container/blobName</c>.</summary>
    public IReadOnlyCollection<string> BlobNames => [.. _blobs.Keys.Order(StringComparer.Ordinal)];

    /// <summary>Every blob a delete was asked for (also one that failed or did not exist), as <c>container/blobName</c>, in order.</summary>
    public IReadOnlyList<string> Deleted => [.. _deleted];

    public StoredBlob? Find(string container, string blobName) =>
        _blobs.TryGetValue(KeyOf(container, blobName), out var blob) ? blob : null;

    public async Task UploadAsync(string container, string blobName, Stream content, string contentType, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(content);

        if (UploadFailure is { } failure)
        {
            throw failure;
        }

        using var buffer = new MemoryStream();
        await content.CopyToAsync(buffer, cancellationToken);
        _blobs[KeyOf(container, blobName)] = new StoredBlob(buffer.ToArray(), contentType);

        if (AfterUpload is { } after)
        {
            await after();
        }
    }

    public Task DeleteAsync(string container, string blobName, CancellationToken cancellationToken)
    {
        _deleted.Enqueue(KeyOf(container, blobName));
        if (DeleteFailure is { } failure)
        {
            throw failure;
        }

        _blobs.TryRemove(KeyOf(container, blobName), out _);
        return Task.CompletedTask;
    }

    public Task<string?> GetReadUrlAsync(string container, string blobName, CancellationToken cancellationToken) =>
        Task.FromResult(ReadUrlUnavailable ? null : $"{LinkPrefix}{KeyOf(container, blobName)}?sig=fake");

    private static string KeyOf(string container, string blobName) => $"{container}/{blobName}";

    internal sealed record StoredBlob(byte[] Content, string ContentType);
}