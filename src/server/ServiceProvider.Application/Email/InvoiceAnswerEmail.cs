using ServiceProvider.Application.AnswerEmails;
using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Application.Email;

/// <summary>
/// The email to the Provider when the Customer rejects or pays an Invoice (Stories 5.9 and 5.10, Design Note 5.10/5.11-T1, decision
/// 9): plain text and simple HTML, no button and no link. All the text is in this file; the sender name is the <c>Email:SenderName</c> setting.
/// </summary>
public static class InvoiceAnswerEmail
{
    /// <summary>Builds the email to <see cref="InvoiceAnswerEmailData.To"/>.</summary>
    /// <exception cref="ArgumentOutOfRangeException">The event type is neither <see cref="InvoiceEventType.InvoiceRejected"/> nor <see cref="InvoiceEventType.InvoicePaid"/>: a new type needs its own words, so it is never sent as a payment.</exception>
    public static EmailMessage Create(InvoiceAnswerEmailData data)
    {
        ArgumentNullException.ThrowIfNull(data);

        var (rejected, verb) = data.Type switch
        {
            InvoiceEventType.InvoiceRejected => (true, "rejected"),
            InvoiceEventType.InvoicePaid => (false, "paid"),
            _ => throw new ArgumentOutOfRangeException(nameof(data), data.Type, "The Invoice event type has no email."),
        };
        var day = AnswerEmailText.FormatDate(data.On);
        var total = AnswerEmailText.FormatMoney(data.Total);

        // A line break in the Customer name would make the subject a header injection; it becomes a space there only.
        // The payment's subject carries the total, the rejection's does not.
        var subject = $"{AnswerEmailText.OneLine(data.CustomerName)} {verb} invoice {data.Number}" + (rejected ? string.Empty : $", {total}");

        var plainParts = new List<string>
        {
            $"{data.CustomerName} {verb} invoice {data.Number} for {data.JobTitle} on {day}.",
            $"Total: {total}.",
        };
        var htmlParts = new List<string>
        {
            $"{AnswerEmailText.Encode(data.CustomerName)} {verb} invoice {AnswerEmailText.Encode(data.Number)} for {AnswerEmailText.Encode(data.JobTitle)} on {day}.",
            $"Total: {total}.",
        };
        if (rejected && data.Comment is not null)
        {
            plainParts.Add($"Comment: “{AnswerEmailText.NormalizeBreaks(data.Comment, "\r\n")}”");
            htmlParts.Add($"Comment: “{AnswerEmailText.NormalizeBreaks(AnswerEmailText.Encode(data.Comment), "<br>")}”");
        }

        var plainText = string.Join(AnswerEmailText.PlainTextSeparator, plainParts);
        var html = string.Concat(htmlParts.Select(part => $"<p>{part}</p>"));

        return new EmailMessage(data.To, subject, html, plainText);
    }
}