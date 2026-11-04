using System.Net.Sockets;

using MailKit.Net.Smtp;
using MailKit.Security;

using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

using MimeKit;
using MimeKit.Utils;

using ServiceProvider.Application.Email;

namespace ServiceProvider.Infrastructure.Email;

/// <summary>
/// Sends over plain SMTP, without authentication or TLS. Local development only (Mailpit): <see cref="EmailOptionsValidator"/>
/// refuses the <see cref="EmailProvider.Smtp"/> provider outside Development.
/// </summary>
internal sealed partial class SmtpEmailSender(IOptions<EmailOptions> options, ILogger<SmtpEmailSender> logger) : IEmailSender
{
    private const string ProviderName = nameof(EmailProvider.Smtp);

    public async Task SendAsync(Application.Email.EmailMessage message, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(message);

        var settings = options.Value;
        var mime = new MimeMessage();
        mime.From.Add(new MailboxAddress(settings.SenderName, settings.FromAddress));
        mime.To.Add(MailboxAddress.Parse(message.To));
        mime.Subject = message.Subject;
        mime.MessageId = MimeUtils.GenerateMessageId();
        mime.Body = new BodyBuilder { HtmlBody = message.HtmlBody, TextBody = message.PlainTextBody }.ToMessageBody();

        try
        {
            using var client = new SmtpClient();
            var host = settings.SmtpHost ?? throw new InvalidOperationException($"{EmailOptions.SectionName}__SmtpHost is not set.");
            await client.ConnectAsync(host, settings.SmtpPort, SecureSocketOptions.None, cancellationToken);
            await client.SendAsync(mime, cancellationToken);
            await client.DisconnectAsync(quit: true, cancellationToken);
            LogAccepted(ProviderName, mime.MessageId, message.RecipientDomain);
        }
        catch (Exception exception) when (exception is SmtpCommandException or SmtpProtocolException or SocketException or IOException)
        {
            // 5xx means the message itself was refused; anything else is the server being unreachable or failing.
            // The reply text can repeat the address: only the SMTP code (or the exception type) is logged and thrown.
            var failure = exception is SmtpCommandException { StatusCode: >= (SmtpStatusCode)500 }
                ? EmailSendFailure.Rejected
                : EmailSendFailure.Unavailable;
            var detail = exception is SmtpCommandException command
                ? $"SMTP {(int)command.StatusCode}, {command.ErrorCode}"
                : exception.GetType().Name;
            LogFailed(ProviderName, failure, detail, message.RecipientDomain);
            throw new EmailSendException(failure, $"The SMTP server did not accept the email ({detail}).");
        }
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "Email accepted by {Provider}. OperationId: {OperationId}, recipient domain: {RecipientDomain}")]
    private partial void LogAccepted(string provider, string operationId, string recipientDomain);

    [LoggerMessage(Level = LogLevel.Warning, Message = "Email not accepted by {Provider}. Failure: {Failure}, detail: {Detail}, recipient domain: {RecipientDomain}")]
    private partial void LogFailed(string provider, EmailSendFailure failure, string detail, string recipientDomain);
}