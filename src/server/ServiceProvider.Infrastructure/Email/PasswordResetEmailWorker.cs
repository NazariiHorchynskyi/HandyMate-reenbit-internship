using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

using ServiceProvider.Application.Email;

namespace ServiceProvider.Infrastructure.Email;

/// <summary>
/// Sends the queued emails of the password reset flow one by one through <see cref="IEmailSender"/> (a singleton, so it is used here
/// directly). A failed send is logged and the next email is sent; it never stops the worker or the API.
/// </summary>
public sealed partial class PasswordResetEmailWorker(
    PasswordResetEmailQueue queue,
    IEmailSender emailSender,
    ILogger<PasswordResetEmailWorker> logger) : BackgroundService
{
    /// <summary>The event name is the key for alerts and metrics; do not rename it.</summary>
    public const string SendFailedEventName = "PasswordResetEmailSendFailed";

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            await foreach (var email in queue.Reader.ReadAllAsync(stoppingToken))
            {
                await SendAsync(email, stoppingToken);
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // The app is stopping; emails still queued are lost (accepted, Design Note 1.4-T1 risk 8).
        }
    }

    private async Task SendAsync(QueuedPasswordResetEmail email, CancellationToken stoppingToken)
    {
        try
        {
            await emailSender.SendAsync(email.Message, stoppingToken);
        }
        catch (EmailSendException exception)
        {
            // The user gets no sign of the failure (the answer was 202 long ago), so it must be visible in the log.
            // Only the subject (constant text), the user id and the failure kind: never the address, the link or the token.
            LogSendFailed(logger, email.Message.Subject, email.UserId, exception.Failure.ToString());
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            // An unexpected error must not stop the worker: the next emails would never be sent, and an exception
            // leaving a BackgroundService stops the host and is logged with its message, which may repeat the address.
            // Also during shutdown. Only the exception type is logged here.
            LogSendFailed(logger, email.Message.Subject, email.UserId, exception.GetType().Name);
        }
        catch (OperationCanceledException exception) when (!stoppingToken.IsCancellationRequested)
        {
            // A timeout inside the sender, not the app stopping: the same as any other failed send.
            LogSendFailed(logger, email.Message.Subject, email.UserId, exception.GetType().Name);
        }
    }

    [LoggerMessage(
        EventId = 2007,
        EventName = SendFailedEventName,
        Level = LogLevel.Error,
        Message = "Email \"{Subject}\" could not be sent to user {UserId} ({Failure}).")]
    private static partial void LogSendFailed(ILogger logger, string subject, Guid userId, string failure);
}