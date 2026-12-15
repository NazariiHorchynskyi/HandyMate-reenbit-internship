using System.Globalization;
using System.Net;

namespace ServiceProvider.Application.AnswerEmails;

/// <summary>
/// The text helpers the Estimate's and the Invoice's answer emails share (Design Note 5.10/5.11-T1, decision 9): US money and
/// date, HTML escaping, line breaks and a one-line subject part.
/// </summary>
public static class AnswerEmailText
{
    /// <summary>The blank line between two parts of the plain text.</summary>
    public const string PlainTextSeparator = "\r\n\r\n";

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

    /// <summary>Makes the web addresses in <paramref name="value"/> not clickable (Story 6.6). A stub until the build.</summary>
    public static string DefuseLinks(string value) => throw new NotImplementedException();

    /// <summary>A line break in a name would make the subject a header injection; it becomes a space there only.</summary>
    public static string OneLine(string value)
    {
        ArgumentNullException.ThrowIfNull(value);

        return value
            .Replace("\r\n", " ", StringComparison.Ordinal)
            .Replace('\r', ' ')
            .Replace('\n', ' ');
    }
}