using System.Net.Mail;

namespace ServiceProvider.Application.Email;

/// <summary>One email: a recipient, a subject, and the same content as HTML and as plain text.</summary>
public sealed record EmailMessage
{
    public EmailMessage(string to, string subject, string htmlBody, string plainTextBody)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(to);
        ArgumentException.ThrowIfNullOrWhiteSpace(subject);
        ArgumentException.ThrowIfNullOrWhiteSpace(htmlBody);
        ArgumentException.ThrowIfNullOrWhiteSpace(plainTextBody);

        if (!MailAddress.TryCreate(to, out var address) || address.Address != to)
        {
            throw new ArgumentException("The recipient must be a plain email address such as user@example.com.", nameof(to));
        }

        // A line break in the subject would let a caller add headers to the message.
        if (subject.Contains('\r', StringComparison.Ordinal) || subject.Contains('\n', StringComparison.Ordinal))
        {
            throw new ArgumentException("The subject must be a single line.", nameof(subject));
        }

        To = to;
        Subject = subject;
        HtmlBody = htmlBody;
        PlainTextBody = plainTextBody;
    }

    public string To { get; }

    public string Subject { get; }

    public string HtmlBody { get; }

    public string PlainTextBody { get; }

    /// <summary>The part after the last '@'. This is the only part of the recipient that may be logged.</summary>
    public string RecipientDomain => To[(To.LastIndexOf('@') + 1)..];
}