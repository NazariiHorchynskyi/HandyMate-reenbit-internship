using ServiceProvider.Application.AnswerEmails;
using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Application.Email;

/// <summary>
/// The email to the Provider when the Customer approves or rejects an Estimate (Story 4.10, Design Note 4.10-T1, decision 6):
/// plain text and simple HTML, no button and no link. All the text is in this file; the sender name is the <c>Email:SenderName</c> setting.
/// </summary>
public static class EstimateAnswerEmail
{
    /// <summary>Builds the email to <see cref="EstimateAnswerEmailData.To"/>.</summary>
    public static EmailMessage Create(EstimateAnswerEmailData data)
    {
        ArgumentNullException.ThrowIfNull(data);

        var verb = data.Type == EstimateEventType.EstimateApproved ? "approved" : "rejected";
        var day = AnswerEmailText.FormatDate(data.On);
        var total = AnswerEmailText.FormatMoney(data.Total);
        var hasComment = data.Type == EstimateEventType.EstimateNotApproved && data.Comment is not null;

        // A line break in the Customer name would make the subject a header injection; it becomes a space there only.
        var subject = $"{AnswerEmailText.OneLine(data.CustomerName)} {verb} estimate {data.Number}";

        var plainParts = new List<string>
        {
            $"{data.CustomerName} {verb} estimate {data.Number} for {data.JobTitle} on {day}.",
            $"Total: {total}.",
        };
        var htmlParts = new List<string>
        {
            $"{AnswerEmailText.Encode(data.CustomerName)} {verb} estimate {AnswerEmailText.Encode(data.Number)} for {AnswerEmailText.Encode(data.JobTitle)} on {day}.",
            $"Total: {total}.",
        };
        if (hasComment)
        {
            plainParts.Add($"Comment: “{AnswerEmailText.NormalizeBreaks(data.Comment!, "\r\n")}”");
            htmlParts.Add($"Comment: “{AnswerEmailText.NormalizeBreaks(AnswerEmailText.Encode(data.Comment!), "<br>")}”");
        }

        var plainText = string.Join(AnswerEmailText.PlainTextSeparator, plainParts);
        var html = string.Concat(htmlParts.Select(part => $"<p>{part}</p>"));

        return new EmailMessage(data.To, subject, html, plainText);
    }
}