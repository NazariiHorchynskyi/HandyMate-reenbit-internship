using Microsoft.Extensions.Options;

namespace ServiceProvider.Infrastructure.Client;

/// <summary>Fails the start of the application when <c>Client:BaseUrl</c> is missing or unusable, so no email goes out with a broken link.</summary>
internal sealed class ClientOptionsValidator : IValidateOptions<ClientOptions>
{
    private const string Key = $"{ClientOptions.SectionName}__{nameof(ClientOptions.BaseUrl)}";

    public ValidateOptionsResult Validate(string? name, ClientOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);

        if (string.IsNullOrWhiteSpace(options.BaseUrl))
        {
            return ValidateOptionsResult.Fail($"{Key} is not set. Use the public address of the client, e.g. https://app.example.com.");
        }

        if (!Uri.TryCreate(options.BaseUrl, UriKind.Absolute, out var uri)
            || (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps)
            || !string.IsNullOrEmpty(uri.Query)
            || !string.IsNullOrEmpty(uri.Fragment)
            || !string.IsNullOrEmpty(uri.UserInfo))
        {
            return ValidateOptionsResult.Fail($"{Key} must be an http(s) address without a query, fragment or user name, e.g. https://app.example.com.");
        }

        // Links carry a secret token: only the local development client may be reached without TLS.
        if (uri.Scheme == Uri.UriSchemeHttp && !uri.IsLoopback)
        {
            return ValidateOptionsResult.Fail($"{Key} must use https. Plain http is allowed only for localhost.");
        }

        return ValidateOptionsResult.Success;
    }
}