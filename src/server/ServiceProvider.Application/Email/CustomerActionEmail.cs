using System.Text;

using ServiceProvider.Application.AnswerEmails;

namespace ServiceProvider.Application.Email;

/// <summary>
/// The email to the Provider when the Customer approves or rejects an Estimate, or rejects or pays an Invoice (Story 6.6, Design
/// Note 6.6-T1): a greeting, one sentence, a box of details, the next step with the link to the Job and a sign-off. All the
/// text is in this file; the sender name is the <c>Email:SenderName</c> setting.
/// </summary>
public static class CustomerActionEmail
{
    /// <summary>The product name in the link and the sign-off. One constant: the name is not final.</summary>
    private const string ProductName = "HandyMate";

    private const string TextFont = "font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:22px;color:#1f2937;";

    /// <summary>Builds the email to <see cref="CustomerActionEmailData.To"/>.</summary>
    /// <exception cref="ArgumentOutOfRangeException">The kind has no email: a new kind needs its own words, so it is never sent as another.</exception>
    public static EmailMessage Create(CustomerActionEmailData data)
    {
        ArgumentNullException.ThrowIfNull(data);

        var words = data.Kind switch
        {
            CustomerActionKind.EstimateApproved => new Words("approved estimate", "approved estimate {number}. The invoice is ready in the app.", "See the estimate and the invoice in the job:", "Approved", false),
            CustomerActionKind.EstimateRejected => new Words("rejected estimate", "rejected estimate {number} and asked for a change.", "Revise the estimate in the job:", "Rejected", true),
            CustomerActionKind.InvoiceRejected => new Words("rejected invoice", "rejected invoice {number} and asked for a change.", "Revise the invoice in the job:", "Rejected", true),
            CustomerActionKind.InvoicePaid => new Words("paid invoice", "paid invoice {number}. The job is now Completed.", "See the job and its profit:", "Paid", false),
            _ => throw new ArgumentOutOfRangeException(nameof(data), data.Kind, "The Customer action has no email."),
        };

        var day = AnswerEmailText.FormatDate(data.On);
        var total = AnswerEmailText.FormatMoney(data.Total);
        var link = data.JobLink.AbsoluteUri;
        // The comment is the Customer's own text from a public page: its web addresses are made not clickable (the one link is the Job's).
        var comment = words.ShowsComment && data.Comment is not null ? AnswerEmailText.DefuseLinks(data.Comment) : null;

        // A line break in the Customer name would make the subject a header injection; it becomes a space there only.
        var subject = $"{AnswerEmailText.OneLine(data.CustomerName)} {words.SubjectEnd} {data.Number}";

        return new EmailMessage(data.To, subject, BuildHtml(data, words, day, total, link, comment), BuildPlainText(data, words, day, total, link, comment));
    }

    private static string BuildPlainText(CustomerActionEmailData data, Words words, string day, string total, string link, string? comment)
    {
        // A line break in a name would add a fake line (a row of the box, an address); each value stays on its own line.
        var customerName = AnswerEmailText.OneLine(data.CustomerName);
        var lines = new List<string>
        {
            "Hello,",
            string.Empty,
            $"{customerName} {words.Sentence.Replace("{number}", AnswerEmailText.OneLine(data.Number), StringComparison.Ordinal)}",
            string.Empty,
            $"Job: {AnswerEmailText.OneLine(data.JobTitle)}",
            $"Customer: {customerName}",
            $"Total: {total}",
            $"{words.AnswerLabel}: {day}",
        };
        if (comment is not null)
        {
            lines.Add($"Comment: \"{AnswerEmailText.NormalizeBreaks(comment, "\r\n")}\"");
        }

        lines.AddRange(
        [
            string.Empty,
            words.NextStep,
            link,
            string.Empty,
            "Thanks,",
            $"The {ProductName} team",
        ]);
        return string.Join("\r\n", lines);
    }

    private static string BuildHtml(CustomerActionEmailData data, Words words, string day, string total, string link, string? comment)
    {
        var html = new StringBuilder();
        html.Append("<div style=\"").Append(TextFont).Append("\">");
        html.Append("<p style=\"margin:0 0 16px 0;\">Hello,</p>");
        html.Append("<p style=\"margin:0 0 16px 0;\">")
            .Append(AnswerEmailText.Encode(data.CustomerName)).Append(' ')
            .Append(words.Sentence.Replace("{number}", AnswerEmailText.Encode(data.Number), StringComparison.Ordinal))
            .Append("</p>");

        html.Append("<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" style=\"width:100%;margin:0 0 16px 0;background-color:#f3f4f6;border-radius:8px;\">");
        AppendRow(html, "Job", AnswerEmailText.Encode(data.JobTitle));
        AppendRow(html, "Customer", AnswerEmailText.Encode(data.CustomerName));
        AppendRow(html, "Total", total);
        AppendRow(html, words.AnswerLabel, day);
        if (comment is not null)
        {
            AppendRow(html, "Comment", $"\"{AnswerEmailText.NormalizeBreaks(AnswerEmailText.Encode(comment), "<br>")}\"");
        }

        html.Append("</table>");

        html.Append("<p style=\"margin:0 0 4px 0;\">").Append(words.NextStep).Append("</p>");
        html.Append("<p style=\"margin:0 0 16px 0;\"><a href=\"").Append(AnswerEmailText.Encode(link)).Append("\">Open the job in ")
            .Append(ProductName).Append("</a></p>");
        html.Append("<p style=\"margin:0;\">Thanks,<br>The ").Append(ProductName).Append(" team</p>");
        html.Append("</div>");
        return html.ToString();
    }

    // The label and the value are one cell each, so a client shows them in two columns.
    private static void AppendRow(StringBuilder html, string label, string encodedValue) =>
        html.Append("<tr><td style=\"padding:6px 12px;width:90px;vertical-align:top;color:#6b7280;\">").Append(label)
            .Append("</td><td style=\"padding:6px 12px;vertical-align:top;font-weight:bold;\">").Append(encodedValue)
            .Append("</td></tr>");

    // The words of one kind: the end of the subject, the sentence after the Customer's name ({number} is replaced), the next step,
    // the label of the answer's date in the box, and whether a rejection's comment has a row.
    private sealed record Words(string SubjectEnd, string Sentence, string NextStep, string AnswerLabel, bool ShowsComment);
}