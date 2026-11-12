using System.Diagnostics.CodeAnalysis;
using System.Threading.Channels;

using Microsoft.Extensions.Logging;

using ServiceProvider.Application.Auth.PasswordReset;
using ServiceProvider.Application.Email;

namespace ServiceProvider.Infrastructure.Email;

/// <summary>
/// The emails of the password reset flow (the reset link and the "Your password was changed" notice) waiting for <see cref="PasswordResetEmailWorker"/>: a bounded in-memory queue, one per process
/// (a singleton). Lost on a restart (Design Note 1.4-T1, risk 8: accepted, the user requests again).
/// </summary>
[SuppressMessage("Naming", "CA1711:Identifiers should not have incorrect suffix", Justification = "It is a queue of emails (first in, first out); the name says what it does.")]
public sealed partial class PasswordResetEmailQueue(ILogger<PasswordResetEmailQueue> logger) : IPasswordResetEmailQueue
{
    /// <summary>
    /// The most emails waiting at once. The IP limits and the one-email-per-address throttle keep the queue short;
    /// the bound only stops memory from growing if the email provider hangs.
    /// </summary>
    public const int Capacity = 1000;

    /// <summary>The event name is the key for alerts and metrics; do not rename it.</summary>
    public const string DroppedEventName = "PasswordResetEmailDropped";

    private readonly Channel<QueuedPasswordResetEmail> _channel = Channel.CreateBounded<QueuedPasswordResetEmail>(
        new BoundedChannelOptions(Capacity)
        {
            // With Wait, TryWrite returns false when the queue is full, so the request never waits.
            FullMode = BoundedChannelFullMode.Wait,
            SingleReader = true,
        });

    /// <summary>Read by the worker.</summary>
    internal ChannelReader<QueuedPasswordResetEmail> Reader => _channel.Reader;

    public void Enqueue(Guid userId, EmailMessage message)
    {
        ArgumentNullException.ThrowIfNull(message);

        if (!_channel.Writer.TryWrite(new QueuedPasswordResetEmail(userId, message)))
        {
            // Not thrown: the answer must stay the same 202. The user can request again.
            LogDropped(logger, message.Subject, userId);
        }
    }

    [LoggerMessage(
        EventId = 2006,
        EventName = DroppedEventName,
        Level = LogLevel.Error,
        Message = "Email \"{Subject}\" for user {UserId} not sent: the send queue is full.")]
    private static partial void LogDropped(ILogger logger, string subject, Guid userId);
}

/// <param name="UserId">The user the email is for; the only value that may be logged.</param>
/// <param name="Message">The email. Holds the address and the link: never logged.</param>
internal sealed record QueuedPasswordResetEmail(Guid UserId, EmailMessage Message)
{
    // The message holds the address and the link with the token: it must not end up in logs through ToString.
    public override string ToString() => $"{nameof(QueuedPasswordResetEmail)} {{ UserId = {UserId} }}";
}