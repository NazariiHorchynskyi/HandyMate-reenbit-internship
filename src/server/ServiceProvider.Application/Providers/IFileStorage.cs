namespace ServiceProvider.Application.Providers;

/// <summary>
/// Port: private file storage for the files users upload (Story 1.7). Implemented in Infrastructure with Azure Blob
/// Storage. The containers are private: a file is shown only through a short-lived read link.
/// </summary>
public interface IFileStorage
{
    /// <summary>The private container of Company logos.</summary>
    public const string LogosContainer = "logos";

    /// <summary>Writes a blob, replacing one with the same name.</summary>
    /// <param name="container">The container, e.g. <see cref="LogosContainer"/>.</param>
    /// <param name="blobName">The blob name, e.g. <c>{providerId}/{guid}.png</c>.</param>
    /// <param name="content">The file; read from its current position to the end.</param>
    /// <param name="contentType">The <c>Content-Type</c> the blob is served with.</param>
    /// <param name="cancellationToken">Cancels the write.</param>
    Task UploadAsync(string container, string blobName, Stream content, string contentType, CancellationToken cancellationToken);

    /// <summary>Deletes a blob; a blob that does not exist is not an error.</summary>
    Task DeleteAsync(string container, string blobName, CancellationToken cancellationToken);

    /// <summary>
    /// A read-only link to a blob, valid for <see cref="LogoRules.ReadLinkLifetime"/> and starting
    /// <see cref="LogoRules.ReadLinkClockSkew"/> in the past. It does not check that the blob exists. Null when the link
    /// could not be made (the storage or the sign-in is unavailable): the failure is logged by the implementation and the
    /// caller goes on without a link, because the data is fine. A cancelled <paramref name="cancellationToken"/> still throws.
    /// </summary>
    Task<string?> GetReadUrlAsync(string container, string blobName, CancellationToken cancellationToken);
}