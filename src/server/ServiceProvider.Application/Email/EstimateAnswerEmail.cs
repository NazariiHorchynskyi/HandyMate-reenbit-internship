using System.Globalization;
using System.Net;

using ServiceProvider.Application.Estimates.AnswerEmails;
using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Application.Email;

/// <summary>
/// The email to the Provider when the Customer approves or rejects an Estimate (Story 4.10, Design Note 4.10-T1, decision 6):
/// plain text and simple HTML, no button and no link. All the text is in this file; the sender name is the <c>Email:SenderName</c> setting.
/// </summary>
public static class EstimateAnswerEmail
{
    private const string PlainTextSeparator = "\r\n\r\n";

    /// <summary>Builds the email to <see cref="EstimateAnswerEmailData.To"/>.</summary>
    public static EmailMessage Create(EstimateAnswerEmailData data)
    {
        ArgumentNullException.ThrowIfNull(data);

        var verb = data.Type == EstimateEventType.EstimateApproved ? "approved" : "rejected";
        var day = data.On.ToString("MM/dd/yyyy", CultureInfo.InvariantCulture);
        var total = FormatMoney(data.Total);
        var hasComment = data.Type == EstimateEventType.EstimateNotApproved && data.Comment is not null;

        // A line break in the Customer name would make the subject a header injection; it becomes a space there only.
        var subject = $"{OneLine(data.CustomerName)} {verb} estimate {data.Number}";

        var plainParts = new List<string>
        {
            $"{data.CustomerName} {verb} estimate {data.Number} for {data.JobTitle} on {day}.",
            $"Total: {total}.",
        };
        var htmlParts = new List<string>
        {
            $"{Encode(data.CustomerName)} {verb} estimate {Encode(data.Number)} for {Encode(data.JobTitle)} on {day}.",
            $"Total: {total}.",
        };
        if (hasComment)
        {
            plainParts.Add($"Comment: “{NormalizeBreaks(data.Comment!, "\r\n")}”");
            htmlParts.Add($"Comment: “{NormalizeBreaks(Encode(data.Comment!), "<br>")}”");
        }

        var plainText = string.Join(PlainTextSeparator, plainParts);
        var html = string.Concat(htmlParts.Select(part => $"<p>{part}</p>"));

        return new EmailMessage(data.To, subject, html, plainText);
    }

    /// <summary>US money with a thousands separator and two decimals, on any server culture: <c>$1,234.56</c>.</summary>
    public static string FormatMoney(decimal amount) => "$" + amount.ToString("#,##0.00", CultureInfo.InvariantCulture);

    private static string Encode(string value) => WebUtility.HtmlEncode(value);

    private static string NormalizeBreaks(string value, string lineBreak) => value
        .Replace("\r\n", "\n", StringComparison.Ordinal)
        .Replace('\r', '\n')
        .Replace("\n", lineBreak, StringComparison.Ordinal);

    private static string OneLine(string value) => value
        .Replace("\r\n", " ", StringComparison.Ordinal)
        .Replace('\r', ' ')
        .Replace('\n', ' ');
}