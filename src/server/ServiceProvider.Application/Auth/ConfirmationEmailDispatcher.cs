using Microsoft.Extensions.Logging;

using ServiceProvider.Application.Email;

namespace ServiceProvider.Application.Auth;

/// <inheritdoc />
public sealed partial class ConfirmationEmailDispatcher(
    IEmailConfirmationService confirmationService,
    IResendThrottle throttle,
    IClientLinkBuilder linkBuilder,
    IEmailSender emailSender,
    ILogger<ConfirmationEmailDispatcher> logger) : IConfirmationEmailDispatcher
{
    /// <summary>The event name is the key for alerts and metrics; do not rename it.</summary>
    public const string SendFailedEventName = "ConfirmationEmailSendFailed";

    public async Task SendAsync(string email, CancellationToken cancellationToken)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(email);

        // Before the account lookup, so the limit applies to every address, registered or not.
        // After sign-up it also stops a "resend" click right behind the first email from sending a second one.
        if (!throttle.TryAcquire(email))
        {
            LogThrottled(logger);
            return;
        }

        var token = await confirmationService.CreateTokenAsync(email, cancellationToken);
        if (token is null)
        {
            return;
        }

        var link = linkBuilder.EmailConfirmationLink(token.UserId, token.Token);

        try
        {
            await emailSender.SendAsync(ConfirmationEmail.Create(email, link), cancellationToken);
        }
        catch (EmailSendException exception)
        {
            // Not rethrown: an error only for registered, unconfirmed emails would show which emails are registered,
            // and after sign-up the account is already saved. The user can ask again, but gets no sign of the failure,
            // so it must be visible in the log: alert on the event name above. Logged: the user id (not personal data,
            // and it finds the account) and the failure kind; never the address, the link or the token.
            LogSendFailed(logger, token.UserId, exception.Failure);
        }
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "Confirmation email not sent: an email was already sent to this address recently.")]
    private static partial void LogThrottled(ILogger logger);

    [LoggerMessage(
        EventId = 2001,
        EventName = SendFailedEventName,
        Level = LogLevel.Error,
        Message = "Confirmation email could not be sent to user {UserId} ({Failure}).")]
    private static partial void LogSendFailed(ILogger logger, Guid userId, EmailSendFailure failure);
}