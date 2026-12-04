using System.Text.RegularExpressions;

namespace ServiceProvider.Api.Logging;

/// <summary>
/// Hides the secret token of an Estimate's link in log text (Story 4.7, Design Note 4.7-T1, decision 6): the Customer's routes carry
/// it in the path, and the request log writes the path. <c>/api/public/estimates/{token}/version</c> is written as
/// <c>/api/public/estimates/{redacted}/version</c>.
/// </summary>
internal static partial class EstimateLinkTokenRedactor
{
    public const string Placeholder = "{redacted}";

    // Whatever follows the prefix in the token alphabet (A-Z a-z 0-9 - _) is hidden, whatever its length, so a longer token or a
    // changed format still stays out of the log.
    private const string Pattern = "(?<=/api/public/estimates/)[A-Za-z0-9_-]+";

    public static string Redact(string? text) =>
        string.IsNullOrEmpty(text) || !text.Contains("/api/public/estimates/", StringComparison.OrdinalIgnoreCase)
            ? text ?? string.Empty
            : TokenInPath().Replace(text, Placeholder);

    [GeneratedRegex(Pattern, RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex TokenInPath();
}