using System.Collections.Concurrent;

using ServiceProvider.Application.Email;
using ServiceProvider.Infrastructure.Email;

namespace ServiceProvider.Infrastructure.Tests.Email;

/// <summary>The in-memory reset email queue and the background worker that sends from it (Design Note 1.4-T1, decision 6).</summary>
public sealed class PasswordResetEmailWorkerTests
{
    private const string Link = "https://app.example.com/reset-password?userId=u&token=secret-token";

    private static readonly TimeSpan Timeout = TimeSpan.FromSeconds(10);

    private readonly ListLogger<PasswordResetEmailQueue> _queueLogger = new();
    private readonly ListLogger<PasswordResetEmailWorker> _workerLogger = new();

    [Fact]
    public async Task Queued_email_is_sent()
    {
        var sender = new FakeSender();
        var queue = new PasswordResetEmailQueue(_queueLogger);
        using var worker = new PasswordResetEmailWorker(queue, sender, _workerLogger);
        await worker.StartAsync(CancellationToken.None);

        queue.Enqueue(Guid.NewGuid(), Message("first@example.com"));

        await sender.WaitForAsync(1);
        Assert.Equal(["first@example.com"], sender.Sent.Select(message => message.To));
        await worker.StopAsync(CancellationToken.None);
    }

    [Fact]
    public async Task Failed_send_is_logged_by_user_id_only_and_the_next_email_is_still_sent()
    {
        var sender = new FakeSender
        {
            Fail = message => message.To == "fails@example.com"
                ? new EmailSendException(EmailSendFailure.Unavailable, "smtp down")
                : null,
        };
        var queue = new PasswordResetEmailQueue(_queueLogger);
        using var worker = new PasswordResetEmailWorker(queue, sender, _workerLogger);
        await worker.StartAsync(CancellationToken.None);
        var failingUser = Guid.NewGuid();

        queue.Enqueue(failingUser, Message("fails@example.com"));
        queue.Enqueue(Guid.NewGuid(), Message("next@example.com"));

        await sender.WaitForAsync(2);
        await worker.StopAsync(CancellationToken.None);
        Assert.Equal(["next@example.com"], sender.Sent.Select(message => message.To));
        Assert.Contains(failingUser.ToString(), _workerLogger.Text, StringComparison.Ordinal);
        Assert.Contains(nameof(EmailSendFailure.Unavailable), _workerLogger.Text, StringComparison.Ordinal);
        AssertNoSecrets(_workerLogger.Text, "fails@example.com");
    }

    [Fact]
    public async Task Failed_password_changed_email_is_logged_with_its_subject_and_the_user_id_only()
    {
        var sender = new FakeSender { Fail = _ => new EmailSendException(EmailSendFailure.Rejected, "rejected") };
        var queue = new PasswordResetEmailQueue(_queueLogger);
        using var worker = new PasswordResetEmailWorker(queue, sender, _workerLogger);
        await worker.StartAsync(CancellationToken.None);
        var user = Guid.NewGuid();

        queue.Enqueue(user, PasswordChangedEmail.Create("changed@example.com", new Uri("https://app.example.com/reset-password")));

        await sender.WaitForAsync(1);
        await worker.StopAsync(CancellationToken.None);
        Assert.Contains($"Email \"{PasswordChangedEmail.Subject}\" could not be sent to user {user}", _workerLogger.Text, StringComparison.Ordinal);
        AssertNoSecrets(_workerLogger.Text, "changed@example.com");
    }

    [Fact]
    public async Task Unexpected_error_does_not_stop_the_worker_and_its_message_is_not_logged()
    {
        var sender = new FakeSender
        {
            // An exception text that repeats the address must not reach the log.
            Fail = message => message.To == "boom@example.com"
                ? new InvalidOperationException("could not send to boom@example.com")
                : null,
        };
        var queue = new PasswordResetEmailQueue(_queueLogger);
        using var worker = new PasswordResetEmailWorker(queue, sender, _workerLogger);
        await worker.StartAsync(CancellationToken.None);
        var failingUser = Guid.NewGuid();

        queue.Enqueue(failingUser, Message("boom@example.com"));
        queue.Enqueue(Guid.NewGuid(), Message("next@example.com"));

        await sender.WaitForAsync(2);
        await worker.StopAsync(CancellationToken.None);
        Assert.Equal(["next@example.com"], sender.Sent.Select(message => message.To));
        Assert.Contains(failingUser.ToString(), _workerLogger.Text, StringComparison.Ordinal);
        Assert.Contains(nameof(InvalidOperationException), _workerLogger.Text, StringComparison.Ordinal);
        AssertNoSecrets(_workerLogger.Text, "boom@example.com");
    }

    [Fact]
    public void Full_queue_drops_the_email_and_logs_the_user_id_only_without_throwing()
    {
        // No worker reads, so the queue fills up.
        var queue = new PasswordResetEmailQueue(_queueLogger);
        for (var i = 0; i < PasswordResetEmailQueue.Capacity; i++)
        {
            queue.Enqueue(Guid.NewGuid(), Message("queued@example.com"));
        }

        Assert.Empty(_queueLogger.Messages);
        var droppedUser = Guid.NewGuid();

        queue.Enqueue(droppedUser, Message("dropped@example.com"));

        var logged = Assert.Single(_queueLogger.Messages);
        Assert.Contains(droppedUser.ToString(), logged, StringComparison.Ordinal);
        Assert.Contains(PasswordResetEmail.Subject, logged, StringComparison.Ordinal);
        AssertNoSecrets(logged, "dropped@example.com");
    }

    [Fact]
    public void Queued_item_ToString_has_no_address_or_link()
    {
        var text = new QueuedPasswordResetEmail(Guid.NewGuid(), Message("provider@example.com")).ToString();

        AssertNoSecrets(text, "provider@example.com");
    }

    private static EmailMessage Message(string to) =>
        PasswordResetEmail.Create(to, new Uri(Link));

    private static void AssertNoSecrets(string text, string email)
    {
        Assert.DoesNotContain(email, text, StringComparison.Ordinal);
        Assert.DoesNotContain("secret-token", text, StringComparison.Ordinal);
        Assert.DoesNotContain("reset-password", text, StringComparison.Ordinal);
    }

    /// <summary>Records sent messages; <see cref="Fail"/> picks the messages that throw instead.</summary>
    private sealed class FakeSender : IEmailSender
    {
        private readonly ConcurrentQueue<EmailMessage> _sent = new();
        private int _attempts;

        public Func<EmailMessage, Exception?> Fail { get; init; } = _ => null;

        public IReadOnlyList<EmailMessage> Sent => [.. _sent];

        public Task SendAsync(EmailMessage message, CancellationToken cancellationToken)
        {
            try
            {
                if (Fail(message) is { } exception)
                {
                    throw exception;
                }

                _sent.Enqueue(message);
                return Task.CompletedTask;
            }
            finally
            {
                Interlocked.Increment(ref _attempts);
            }
        }

        /// <summary>Waits until this many sends were tried (sent or failed), and a moment for the worker to log.</summary>
        public async Task WaitForAsync(int attempts)
        {
            var deadline = DateTime.UtcNow + Timeout;
            while (Volatile.Read(ref _attempts) < attempts)
            {
                Assert.True(DateTime.UtcNow < deadline, $"Expected {attempts} send attempts.");
                await Task.Delay(20);
            }
        }
    }
}