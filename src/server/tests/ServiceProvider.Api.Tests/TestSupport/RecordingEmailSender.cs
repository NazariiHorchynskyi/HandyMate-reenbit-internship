using ServiceProvider.Application.Email;

namespace ServiceProvider.Api.Tests.TestSupport;

/// <summary>Keeps every message instead of sending it, or fails when <see cref="Failure"/> is set.</summary>
internal sealed class RecordingEmailSender : IEmailSender
{
    private readonly List<EmailMessage> _sent = [];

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

    public EmailSendException? Failure { get; init; }

    public Task SendAsync(EmailMessage message, CancellationToken cancellationToken)
    {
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