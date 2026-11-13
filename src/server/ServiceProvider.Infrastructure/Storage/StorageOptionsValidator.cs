using Microsoft.Extensions.Options;

namespace ServiceProvider.Infrastructure.Storage;

/// <summary>Fails the start of the application when the storage settings are missing or ambiguous, so no upload fails later with a vague error.</summary>
internal sealed class StorageOptionsValidator : IValidateOptions<StorageOptions>
{
    private const string Prefix = StorageOptions.SectionName;

    public ValidateOptionsResult Validate(string? name, StorageOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);

        var hasEndpoint = !string.IsNullOrWhiteSpace(options.BlobEndpoint);
        var hasConnectionString = !string.IsNullOrWhiteSpace(options.ConnectionString);
        var errors = new List<string>();

        if (hasEndpoint == hasConnectionString)
        {
            errors.Add(hasEndpoint
                ? $"Set only one of {Prefix}__BlobEndpoint and {Prefix}__ConnectionString, not both."
                : $"{Prefix}__BlobEndpoint is not set (in Azure the API signs in with its managed identity). "
                    + $"For local use set {Prefix}__ConnectionString through environment variables or user secrets instead.");
        }

        if (hasEndpoint && !IsAbsoluteUri(options.BlobEndpoint, Uri.UriSchemeHttps))
        {
            errors.Add($"{Prefix}__BlobEndpoint must be an https address such as https://name.blob.core.windows.net/.");
        }

        if (!string.IsNullOrWhiteSpace(options.PublicBlobEndpoint))
        {
            if (!hasConnectionString)
            {
                errors.Add($"{Prefix}__PublicBlobEndpoint is used only with {Prefix}__ConnectionString (local use).");
            }
            else if (!IsAbsoluteUri(options.PublicBlobEndpoint, Uri.UriSchemeHttp, Uri.UriSchemeHttps))
            {
                errors.Add($"{Prefix}__PublicBlobEndpoint must be an http(s) address such as http://localhost:10000/devstoreaccount1.");
            }
        }

        return errors.Count == 0 ? ValidateOptionsResult.Success : ValidateOptionsResult.Fail(errors);
    }

    private static bool IsAbsoluteUri(string? value, params string[] schemes) =>
        Uri.TryCreate(value, UriKind.Absolute, out var uri)
        && schemes.Contains(uri.Scheme, StringComparer.Ordinal)
        && string.IsNullOrEmpty(uri.Query)
        && string.IsNullOrEmpty(uri.Fragment)
        && string.IsNullOrEmpty(uri.UserInfo);
}