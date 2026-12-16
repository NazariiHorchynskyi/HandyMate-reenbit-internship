using ServiceProvider.Application.Email;

namespace ServiceProvider.Api.Tests.TestSupport;

/// <summary>Keeps every message instead of sending it, or fails when <see cref="Failure"/> is set.</summary>
internal sealed class RecordingEmailSender : IEmailSender
{
    private readonly List<EmailMessage> _sent = [];
    private readonly List<EmailMessage> _attempts = [];

    public IReadOnlyList<EmailMessage> Sent
    {
        get
        {
            lock (_sent)
            {
                return [.. _sent];
            }
        }
    }

    /// <summary>Every message the worker tried to send, including the ones that failed.</summary>
    public IReadOnlyList<EmailMessage> Attempts
    {
        get
        {
            lock (_attempts)
            {
                return [.. _attempts];
            }
        }
    }

    public EmailSendException? Failure { get; init; }

    public Task SendAsync(EmailMessage message, CancellationToken cancellationToken)
    {
        lock (_attempts)
        {
            _attempts.Add(message);
        }

        if (Failure is not null)
        {
            throw Failure;
        }

        lock (_sent)
        {
            _sent.Add(message);
        }

        return Task.CompletedTask;
    }
}