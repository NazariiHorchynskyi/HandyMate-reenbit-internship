namespace ServiceProvider.Application.Email;

/// <summary>Port: sends one email through the configured provider. Implemented in Infrastructure (Azure Communication Services, or SMTP to Mailpit locally).</summary>
public interface IEmailSender
{
    /// <summary>
    /// Submits the message to the provider. Success means the provider accepted it, not that it was delivered.
    /// </summary>
    /// <exception cref="EmailSendException">The provider refused the message or could not be reached.</exception>
    Task SendAsync(EmailMessage message, CancellationToken cancellationToken);
}