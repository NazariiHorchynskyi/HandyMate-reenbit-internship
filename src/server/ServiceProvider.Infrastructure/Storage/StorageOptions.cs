namespace ServiceProvider.Infrastructure.Storage;

/// <summary>
/// Where the private file storage (Azure Blob Storage) is, bound from the <c>Storage</c> section. Exactly one of
/// <see cref="BlobEndpoint"/> and <see cref="ConnectionString"/> is set; <see cref="StorageOptionsValidator"/> checks it on start.
/// </summary>
public sealed class StorageOptions
{
    public const string SectionName = "Storage";

    /// <summary>
    /// Blob endpoint of the storage account (<c>https://name.blob.core.windows.net/</c>). In Azure the API signs in with
    /// its managed identity (<c>AZURE_CLIENT_ID</c>) and signs read links with a user delegation key, so there is no
    /// secret. Used instead of <see cref="ConnectionString"/>, never together with it.
    /// </summary>
    public string? BlobEndpoint { get; set; }

    /// <summary>
    /// Connection string with an account key, for local use (Azurite). A secret in real accounts: set it through
    /// environment variables or user secrets, never in git. Used instead of <see cref="BlobEndpoint"/>, never together with it.
    /// </summary>
    public string? ConnectionString { get; set; }

    /// <summary>
    /// With <see cref="ConnectionString"/> only: the address of the account as the browser reaches it, e.g.
    /// <c>http://localhost:10000/devstoreaccount1</c>. Read links start with it instead of the host in the connection
    /// string (<c>azurite</c> in Docker Compose), which the browser cannot reach. Empty: the connection string's own address.
    /// </summary>
    public string? PublicBlobEndpoint { get; set; }
}