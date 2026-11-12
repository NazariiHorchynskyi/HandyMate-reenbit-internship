using Microsoft.AspNetCore.WebUtilities;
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

    /// <summary>The client page that sets a new password (Story 1.4). One constant, like <see cref="VerifyEmailPath"/>.</summary>
    public const string ResetPasswordPath = "/reset-password";

    public Uri EmailConfirmationLink(Guid userId, string token) => Build(VerifyEmailPath, userId, token);

    public Uri PasswordResetLink(Guid userId, string token) => Build(ResetPasswordPath, userId, token);

    // The same page: without userId and token it shows the "Forgot your password?" form.
    public Uri ForgotPasswordLink() => new($"{BaseUrl}{ResetPasswordPath}");

    private string BaseUrl => options.Value.BaseUrl.TrimEnd('/');

    private Uri Build(string path, Guid userId, string token)
    {
        ArgumentException.ThrowIfNullOrEmpty(token);

        // Identity tokens are Base64 and contain '+', '/' and '='; AddQueryString escapes them so they survive the query string.
        var query = new Dictionary<string, string?>
        {
            ["userId"] = userId.ToString(),
            ["token"] = token,
        };

        return new Uri(QueryHelpers.AddQueryString($"{BaseUrl}{path}", query));
    }
}