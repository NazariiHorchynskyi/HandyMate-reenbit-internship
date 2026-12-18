using System.Text.RegularExpressions;

namespace ServiceProvider.Api.Logging;

/// <summary>
/// Hides the secret token of an Estimate's or an Invoice's link in log text (Story 4.7, Design Note 4.7-T1, decision 6; Story 5.9,
/// Design Note 5.9-T1, decision 5): the Customer's routes carry it in the path, and the request log writes the path.
/// <c>/api/public/estimates/{token}/version</c> is written as <c>/api/public/estimates/{redacted}/version</c>, and the same for
/// <c>/api/public/invoices/</c>. The value of <c>access_token=</c> in a query is hidden too (Story 6.7, live updates T1, decision 8):
/// a browser's WebSocket to a hub can send the Provider's access token only there, and the request log writes the query. The key
/// is found also when it is percent-encoded (<c>access%5Ftoken=</c>), as ASP.NET decodes it.
/// </summary>
internal static partial class DocumentLinkTokenRedactor
{
    public const string Placeholder = "{redacted}";

    private const string EstimatesPrefix = "/api/public/estimates/";
    private const string InvoicesPrefix = "/api/public/invoices/";
    private const string AccessTokenKey = "access_token=";

    // Whatever follows either prefix in the token alphabet (A-Z a-z 0-9 - _) is hidden, whatever its length, so a longer token or a
    // changed format still stays out of the log.
    private const string Pattern = "(?<=/api/public/(?:estimates|invoices)/)[A-Za-z0-9_-]+";

    // One query parameter: its key and its value up to the next & or space. The key is decoded before it is compared, because ASP.NET
    // decodes a percent-encoded key (access%5Ftoken=) and reads it as access_token.
    private const string QueryParameterPattern = @"(?<=[?&])(?<key>[^=&\s]+)=(?<value>[^&\s#]+)";

    public static string Redact(string? text)
    {
        if (string.IsNullOrEmpty(text))
        {
            return string.Empty;
        }

        if (text.Contains(EstimatesPrefix, StringComparison.OrdinalIgnoreCase) || text.Contains(InvoicesPrefix, StringComparison.OrdinalIgnoreCase))
        {
            text = TokenInPath().Replace(text, Placeholder);
        }

        // A percent sign may hide the key's characters, so any text with one is looked at.
        return text.Contains(AccessTokenKey, StringComparison.OrdinalIgnoreCase) || text.Contains('%', StringComparison.Ordinal)
            ? QueryParameter().Replace(text, HideAccessToken)
            : text;
    }

    private static string HideAccessToken(Match match)
    {
        var key = match.Groups["key"].Value;
        return IsAccessTokenKey(key) ? $"{key}={Placeholder}" : match.Value;
    }

    private static bool IsAccessTokenKey(string key)
    {
        try
        {
            return string.Equals(Uri.UnescapeDataString(key), "access_token", StringComparison.OrdinalIgnoreCase);
        }
        catch (UriFormatException)
        {
            return false;
        }
    }

    [GeneratedRegex(QueryParameterPattern, RegexOptions.CultureInvariant)]
    private static partial Regex QueryParameter();

    [GeneratedRegex(Pattern, RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex TokenInPath();
}