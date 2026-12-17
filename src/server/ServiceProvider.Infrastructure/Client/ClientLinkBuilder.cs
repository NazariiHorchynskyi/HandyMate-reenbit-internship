using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Extensions.Options;

using ServiceProvider.Application.Auth;
using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Jobs;

namespace ServiceProvider.Infrastructure.Client;

/// <summary>Builds links to client pages from <c>Client:BaseUrl</c>: the email links and the Estimate and Invoice page links (Design Notes 4.6-T1, 5.3-T1, 6.6-T1).</summary>
public sealed class ClientLinkBuilder(IOptions<ClientOptions> options) : IClientLinkBuilder, IEstimateLinkBuilder, IInvoiceLinkBuilder, IJobLinkBuilder
{
    /// <summary>
    /// The client page that confirms the email. One constant: if the client page task uses another route, this is the only line to change.
    /// </summary>
    public const string VerifyEmailPath = "/verify-email";

    /// <summary>The client page that sets a new password (Story 1.4). One constant, like <see cref="VerifyEmailPath"/>.</summary>
    public const string ResetPasswordPath = "/reset-password";

    /// <summary>The Customer's page of an Estimate (Story 4.7 builds it): <c>/e/{token}</c>. One constant, like <see cref="VerifyEmailPath"/>.</summary>
    public const string EstimatePagePath = "/e";

    /// <summary>The Customer's page of an Invoice (Story 5.9 builds it): <c>/i/{token}</c>. One constant, like <see cref="VerifyEmailPath"/>.</summary>
    public const string InvoicePagePath = "/i";

    /// <summary>The Provider's page of a Job: <c>/jobs/{jobId}</c>, the route of the client's Job page (Story 6.6). One constant, like <see cref="EstimatePagePath"/> and <see cref="InvoicePagePath"/>.</summary>
    public const string JobPagePath = "/jobs";

    public Uri InvoicePageLink(string token) => PageLink(InvoicePagePath, token);

    public Uri EstimatePageLink(string token) => PageLink(EstimatePagePath, token);

    // Only the id after the path: no token, no query. The Provider signs in first, then the client opens the Job.
    public Uri JobPageLink(Guid jobId)
    {
        // An empty id would open a page of a Job that cannot exist; PageLink refuses an empty token the same way.
        if (jobId == Guid.Empty)
        {
            throw new ArgumentException("The Job id is empty.", nameof(jobId));
        }

        return new Uri($"{BaseUrl}{JobPagePath}/{jobId}");
    }

    public Uri EmailConfirmationLink(Guid userId, string token) => Build(VerifyEmailPath, userId, token);

    public Uri PasswordResetLink(Guid userId, string token) => Build(ResetPasswordPath, userId, token);

    // The same page: without userId and token it shows the "Forgot your password?" form.
    public Uri ForgotPasswordLink() => new($"{BaseUrl}{ResetPasswordPath}");

    private string BaseUrl => options.Value.BaseUrl.TrimEnd('/');

    // The Customer's page of a document: {BaseUrl}{path}/{token}.
    private Uri PageLink(string path, string token)
    {
        ArgumentException.ThrowIfNullOrEmpty(token);

        // The token is Base64Url, safe in a path; escaped anyway so no value can change the path.
        return new Uri($"{BaseUrl}{path}/{Uri.EscapeDataString(token)}");
    }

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