using System.Globalization;
using System.Net;
using System.Text.RegularExpressions;

namespace ServiceProvider.Application.AnswerEmails;

/// <summary>
/// The text helpers the Provider's emails about a Customer's answer share (Design Notes 5.10/5.11-T1, decision 9, and 6.6-T1): US
/// money and date, HTML escaping, line breaks and a one-line value.
/// </summary>
public static partial class AnswerEmailText
{
    [GeneratedRegex("(://|www\\.)", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex LinkStart();

    /// <summary>US money with a thousands separator and two decimals, on any server culture: <c>$1,234.56</c>.</summary>
    public static string FormatMoney(decimal amount) => "$" + amount.ToString("#,##0.00", CultureInfo.InvariantCulture);

    /// <summary>The US date, on any server culture: <c>11/21/2026</c>.</summary>
    public static string FormatDate(DateOnly day) => day.ToString("MM/dd/yyyy", CultureInfo.InvariantCulture);

    public static string Encode(string value) => WebUtility.HtmlEncode(value);

    /// <summary>Every kind of line break in <paramref name="value"/> becomes <paramref name="lineBreak"/>.</summary>
    public static string NormalizeBreaks(string value, string lineBreak)
    {
        ArgumentNullException.ThrowIfNull(value);

        return value
            .Replace("\r\n", "\n", StringComparison.Ordinal)
            .Replace('\r', '\n')
            .Replace("\n", lineBreak, StringComparison.Ordinal);
    }

    /// <summary>
    /// Makes the web addresses in <paramref name="value"/> not clickable: an invisible zero-width space goes after <c>://</c> and
    /// <c>www.</c>, where a mail client looks for a link. It is for text the Customer wrote on a public page (the comment), so that
    /// it cannot pass for the one link of the email. A bare domain without either is not covered: no text can promise that.
    /// </summary>
    public static string DefuseLinks(string value)
    {
        ArgumentNullException.ThrowIfNull(value);

        return LinkStart().Replace(value, "$1\u200B");
    }

    /// <summary>A line break in a name would make the subject a header injection, or a fake line in the plain text; it becomes a space there only.</summary>
    public static string OneLine(string value)
    {
        ArgumentNullException.ThrowIfNull(value);

        return value
            .Replace("\r\n", " ", StringComparison.Ordinal)
            .Replace('\r', ' ')
            .Replace('\n', ' ');
    }
}