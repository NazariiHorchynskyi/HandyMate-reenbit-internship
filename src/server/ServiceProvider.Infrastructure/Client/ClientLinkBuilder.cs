using Microsoft.Extensions.Options;

using ServiceProvider.Application.Auth;

namespace ServiceProvider.Infrastructure.Client;

/// <summary>Builds links to client pages from <c>Client:BaseUrl</c>.</summary>
public sealed class ClientLinkBuilder(IOptions<ClientOptions> options) : IClientLinkBuilder
{
    /// <summary>
    /// The client page that confirms the email. One constant: if the client page task uses another route, this is the only line to change.
    /// </summary>
    public const string VerifyEmailPath = "/verify-email";

    public Uri EmailConfirmationLink(Guid userId, string token)
    {
        ArgumentException.ThrowIfNullOrEmpty(token);

        var baseUrl = options.Value.BaseUrl.TrimEnd('/');

        // Identity tokens are Base64 and contain '+', '/' and '='; they must be escaped to survive the query string.
        return new Uri($"{baseUrl}{VerifyEmailPath}?userId={Uri.EscapeDataString(userId.ToString())}&token={Uri.EscapeDataString(token)}");
    }
}