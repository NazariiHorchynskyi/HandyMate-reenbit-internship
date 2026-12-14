using System.Text.RegularExpressions;

namespace ServiceProvider.Api.Logging;

/// <summary>
/// Hides the secret token of an Estimate's or an Invoice's link in log text (Story 4.7, Design Note 4.7-T1, decision 6; Story 5.9,
/// Design Note 5.9-T1, decision 5): the Customer's routes carry it in the path, and the request log writes the path.
/// <c>/api/public/estimates/{token}/version</c> is written as <c>/api/public/estimates/{redacted}/version</c>, and the same for
/// <c>/api/public/invoices/</c>.
/// </summary>
internal static partial class DocumentLinkTokenRedactor
{
    public const string Placeholder = "{redacted}";

    private const string EstimatesPrefix = "/api/public/estimates/";
    private const string InvoicesPrefix = "/api/public/invoices/";

    // Whatever follows either prefix in the token alphabet (A-Z a-z 0-9 - _) is hidden, whatever its length, so a longer token or a
    // changed format still stays out of the log.
    private const string Pattern = "(?<=/api/public/(?:estimates|invoices)/)[A-Za-z0-9_-]+";

    public static string Redact(string? text) =>
        string.IsNullOrEmpty(text)
        || !(text.Contains(EstimatesPrefix, StringComparison.OrdinalIgnoreCase) || text.Contains(InvoicesPrefix, StringComparison.OrdinalIgnoreCase))
            ? text ?? string.Empty
            : TokenInPath().Replace(text, Placeholder);

    [GeneratedRegex(Pattern, RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex TokenInPath();
}