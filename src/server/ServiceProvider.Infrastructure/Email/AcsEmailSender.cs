using Azure;
using Azure.Communication.Email;

using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

using ServiceProvider.Application.Email;

namespace ServiceProvider.Infrastructure.Email;

/// <summary>Sends through Azure Communication Services Email. Success means ACS accepted the message (<see cref="WaitUntil.Started"/>), not that it was delivered.</summary>
internal sealed partial class AcsEmailSender(EmailClient client, IOptions<EmailOptions> options, ILogger<AcsEmailSender> logger) : IEmailSender
{
    private const string ProviderName = nameof(EmailProvider.AzureCommunicationServices);

    public async Task SendAsync(Application.Email.EmailMessage message, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(message);

        var content = new EmailContent(message.Subject)
        {
            PlainText = message.PlainTextBody,
            Html = message.HtmlBody,
        };
        var recipients = new EmailRecipients([new EmailAddress(message.To)]);
        // The display name of the sender is the sender username of the verified domain in Azure; the SDK takes only the address.
        var acsMessage = new Azure.Communication.Email.EmailMessage(options.Value.FromAddress, recipients, content);

        try
        {
            var operation = await client.SendAsync(WaitUntil.Started, acsMessage, cancellationToken);
            LogAccepted(ProviderName, operation.Id, message.RecipientDomain);
        }
        catch (RequestFailedException exception)
        {
            // The exception text can repeat the address: only the status and error code are logged and thrown.
            var failure = IsPermanentRefusal(exception.Status) ? EmailSendFailure.Rejected : EmailSendFailure.Unavailable;
            var detail = $"HTTP {exception.Status}, {exception.ErrorCode ?? "no error code"}";
            LogFailed(ProviderName, failure, detail, message.RecipientDomain);
            throw new EmailSendException(failure, $"Azure Communication Services did not accept the email ({detail}).");
        }
    }

    // 4xx means the request itself was refused; 408 and 429 (and every 5xx) may work later.
    private static bool IsPermanentRefusal(int status) => status is >= 400 and < 500 and not 408 and not 429;

    [LoggerMessage(Level = LogLevel.Information, Message = "Email accepted by {Provider}. OperationId: {OperationId}, recipient domain: {RecipientDomain}")]
    private partial void LogAccepted(string provider, string operationId, string recipientDomain);

    [LoggerMessage(Level = LogLevel.Warning, Message = "Email not accepted by {Provider}. Failure: {Failure}, detail: {Detail}, recipient domain: {RecipientDomain}")]
    private partial void LogFailed(string provider, EmailSendFailure failure, string detail, string recipientDomain);
}