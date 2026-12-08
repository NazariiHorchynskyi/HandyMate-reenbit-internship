using NSubstitute;

using ServiceProvider.Application.Email;
using ServiceProvider.Application.Estimates.AnswerEmails;
using ServiceProvider.Application.Tests.Email;
using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Application.Tests.Estimates.AnswerEmails;

/// <summary>
/// One pass of the email to the Provider when the Customer answers (Design Note 4.10-T1, decisions 2, 4 and 7), with a fake
/// outbox, a fake sender and a fixed clock: the marks after a send, a failed try and the last try, and logs with ids only.
/// </summary>
public sealed class SendEstimateAnswerEmailsHandlerTests
{
    private const string Owner = "owner@example.com";
    private const string Comment = "Too much, sorry";
    private static readonly DateTimeOffset Now = new(2026, 11, 21, 18, 0, 0, TimeSpan.Zero);

    private readonly IEstimateAnswerEmailOutbox _outbox = Substitute.For<IEstimateAnswerEmailOutbox>();
    private readonly ListLogger<SendEstimateAnswerEmailsHandler> _logger = new();
    private readonly List<EmailMessage> _sent = [];

    [Fact]
    public async Task A_claimed_event_is_sent_to_the_address_read_and_marked_sent()
    {
        var (claimed, data) = Claim(attempt: 1, EstimateEventType.EstimateNotApproved);

        var count = await Handler(_ => null).HandleAsync(CancellationToken.None);

        Assert.Equal(1, count);
        var message = Assert.Single(_sent);
        Assert.Equal((Owner, "Linda Brown rejected estimate E-0001"), (message.To, message.Subject));
        await _outbox.Received(1).MarkSentAsync(claimed, Now, Arg.Any<CancellationToken>());
        await AssertNoOtherMarkAsync(sent: 1, retry: 0, failed: 0);
        AssertLogHasIdsOnly(data);
    }

    [Theory]
    [InlineData(1, 30)]
    [InlineData(2, 120)]
    public async Task A_failed_try_before_the_last_is_due_again_after_the_growing_wait(int attempt, int waitSeconds)
    {
        var (claimed, data) = Claim(attempt, EstimateEventType.EstimateNotApproved);

        await Handler(_ => new EmailSendException(EmailSendFailure.Unavailable, $"refused {Owner}: {Comment}")).HandleAsync(CancellationToken.None);

        await _outbox.Received(1).MarkRetryAsync(claimed, Now.AddSeconds(waitSeconds), Arg.Any<CancellationToken>());
        await AssertNoOtherMarkAsync(sent: 0, retry: 1, failed: 0);
        Assert.Contains(nameof(EmailSendFailure.Unavailable), _logger.Text, StringComparison.Ordinal);
        AssertLogHasIdsOnly(data);
    }

    [Fact]
    public async Task The_third_failed_try_gives_up_and_logs_it_with_the_ids_only()
    {
        var (claimed, data) = Claim(attempt: 3, EstimateEventType.EstimateNotApproved);

        await Handler(_ => new EmailSendException(EmailSendFailure.Rejected, $"refused {Owner}: {Comment}")).HandleAsync(CancellationToken.None);

        await _outbox.Received(1).MarkFailedAsync(claimed, Now, Arg.Any<CancellationToken>());
        await AssertNoOtherMarkAsync(sent: 0, retry: 0, failed: 1);
        Assert.Contains("gave up", _logger.Text, StringComparison.OrdinalIgnoreCase);
        Assert.Contains(nameof(EmailSendFailure.Rejected), _logger.Text, StringComparison.Ordinal);
        AssertLogHasIdsOnly(data);
    }

    [Fact]
    public async Task An_unexpected_error_of_the_sender_is_a_failed_try_and_only_its_type_is_logged()
    {
        var (claimed, data) = Claim(attempt: 1, EstimateEventType.EstimateNotApproved);

        await Handler(_ => new InvalidOperationException($"boom for {Owner}: {Comment}")).HandleAsync(CancellationToken.None);

        await _outbox.Received(1).MarkRetryAsync(claimed, Now.AddSeconds(30), Arg.Any<CancellationToken>());
        Assert.Contains(nameof(InvalidOperationException), _logger.Text, StringComparison.Ordinal);
        AssertLogHasIdsOnly(data);
    }

    [Fact]
    public async Task One_failed_event_does_not_stop_the_next_one()
    {
        var (first, firstData) = Claim(attempt: 1, EstimateEventType.EstimateApproved, to: "fails@example.com");
        var (second, _) = Claim(attempt: 1, EstimateEventType.EstimateApproved);
        _outbox.ClaimDueAsync(Now, Arg.Any<CancellationToken>()).Returns([first, second]);

        await Handler(message => message.To == "fails@example.com" ? new EmailSendException() : null).HandleAsync(CancellationToken.None);

        Assert.Equal([Owner], _sent.Select(message => message.To));
        await _outbox.Received(1).MarkRetryAsync(first, Now.AddSeconds(30), Arg.Any<CancellationToken>());
        await _outbox.Received(1).MarkSentAsync(second, Now, Arg.Any<CancellationToken>());
        Assert.DoesNotContain("fails@example.com", _logger.Text, StringComparison.Ordinal);
        Assert.Contains(firstData.EventId.ToString(), _logger.Text, StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_mark_that_throws_after_a_send_does_not_stop_the_other_claimed_events_and_logs_that_event_id_only()
    {
        var (first, firstData) = Claim(attempt: 1, EstimateEventType.EstimateNotApproved);
        var (second, secondData) = Claim(attempt: 1, EstimateEventType.EstimateApproved);
        var (third, thirdData) = Claim(attempt: 1, EstimateEventType.EstimateApproved);
        _outbox.ClaimDueAsync(Now, Arg.Any<CancellationToken>()).Returns([first, second, third]);
        _outbox.MarkSentAsync(first, Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>())
            .Returns(Task.FromException(new InvalidOperationException($"mark failed for {Owner}: {Comment}")));

        Assert.Equal(3, await Handler(_ => null).HandleAsync(CancellationToken.None));

        Assert.Equal(3, _sent.Count);
        await _outbox.Received(1).MarkSentAsync(second, Now, Arg.Any<CancellationToken>());
        await _outbox.Received(1).MarkSentAsync(third, Now, Arg.Any<CancellationToken>());
        var failure = Assert.Single(_logger.Messages, message => message.Contains(nameof(InvalidOperationException), StringComparison.Ordinal));
        Assert.Contains(firstData.EventId.ToString(), failure, StringComparison.Ordinal);
        Assert.DoesNotContain(secondData.EventId.ToString(), failure, StringComparison.Ordinal);
        Assert.DoesNotContain(thirdData.EventId.ToString(), failure, StringComparison.Ordinal);
        AssertLogHasIdsOnly(secondData);
    }

    [Fact]
    public async Task An_event_gone_with_its_Estimate_is_neither_sent_nor_marked()
    {
        var claimed = new ClaimedEstimateEvent(Guid.NewGuid(), 1);
        _outbox.ClaimDueAsync(Now, Arg.Any<CancellationToken>()).Returns([claimed]);
        _outbox.FindAsync(claimed.EventId, Arg.Any<CancellationToken>()).Returns((EstimateAnswerEmailData?)null);

        Assert.Equal(1, await Handler(_ => null).HandleAsync(CancellationToken.None));

        Assert.Empty(_sent);
        await AssertNoOtherMarkAsync(sent: 0, retry: 0, failed: 0);
        Assert.Contains(claimed.EventId.ToString(), _logger.Text, StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_stop_during_a_send_lets_that_send_and_its_mark_finish_and_claims_nothing_more()
    {
        using var stopping = new CancellationTokenSource();
        var (first, _) = Claim(attempt: 1, EstimateEventType.EstimateApproved);
        var (second, _) = Claim(attempt: 1, EstimateEventType.EstimateApproved, to: "second@example.com");
        _outbox.ClaimDueAsync(Now, Arg.Any<CancellationToken>()).Returns([first, second]);
        var tokens = new List<CancellationToken>();
        CancellationToken? markToken = null;
        _outbox.MarkSentAsync(first, Arg.Any<DateTimeOffset>(), Arg.Do<CancellationToken>(token => markToken = token)).Returns(Task.CompletedTask);
        var handler = Handler(_ => null, onSend: token =>
        {
            tokens.Add(token);
            stopping.Cancel();
        });

        await handler.HandleAsync(stopping.Token);

        Assert.False(Assert.Single(tokens).IsCancellationRequested);
        Assert.Equal([Owner], _sent.Select(message => message.To));
        await _outbox.Received(1).MarkSentAsync(first, Now, Arg.Any<CancellationToken>());
        await _outbox.DidNotReceive().MarkSentAsync(second, Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>());
        Assert.False(Assert.NotNull(markToken).IsCancellationRequested);
    }

    [Fact]
    public async Task A_send_that_runs_past_its_timeout_is_a_failed_try_and_only_the_cancellation_type_is_logged()
    {
        var (claimed, data) = Claim(attempt: 1, EstimateEventType.EstimateNotApproved);
        var sender = Substitute.For<IEmailSender>();
        sender.SendAsync(Arg.Any<EmailMessage>(), Arg.Any<CancellationToken>())
            .Returns(call => Task.Delay(Timeout.Infinite, call.Arg<CancellationToken>()));

        await new SendEstimateAnswerEmailsHandler(_outbox, sender, new ImmediateTimersTimeProvider(Now), _logger)
            .HandleAsync(CancellationToken.None);

        await _outbox.Received(1).MarkRetryAsync(claimed, Now.AddSeconds(30), Arg.Any<CancellationToken>());
        await AssertNoOtherMarkAsync(sent: 0, retry: 1, failed: 0);
        Assert.Contains(nameof(TaskCanceledException), _logger.Text, StringComparison.Ordinal);
        AssertLogHasIdsOnly(data);
    }

    [Fact]
    public async Task A_cancellation_because_the_app_stops_is_not_a_failed_try_and_marks_nothing()
    {
        using var stopping = new CancellationTokenSource();
        Claim(attempt: 1, EstimateEventType.EstimateApproved);
        var sender = Substitute.For<IEmailSender>();
        sender.SendAsync(Arg.Any<EmailMessage>(), Arg.Any<CancellationToken>()).Returns<Task>(_ =>
        {
            stopping.Cancel();
            throw new OperationCanceledException(stopping.Token);
        });

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() =>
            new SendEstimateAnswerEmailsHandler(_outbox, sender, new FixedTimeProvider(Now), _logger).HandleAsync(stopping.Token));

        await AssertNoOtherMarkAsync(sent: 0, retry: 0, failed: 0);
    }

    [Fact]
    public void A_whole_batch_of_sends_fits_in_the_lease()
    {
        Assert.True(EstimateAnswerEmailPolicy.SendTimeout < EstimateAnswerEmailPolicy.Lease);
        Assert.True(EstimateAnswerEmailPolicy.BatchSize * EstimateAnswerEmailPolicy.SendTimeout < EstimateAnswerEmailPolicy.Lease);
    }

    [Theory]
    [InlineData(1, 30)]
    [InlineData(2, 120)]
    public void The_wait_grows_after_each_failed_try(int attempt, int seconds)
    {
        Assert.Equal(TimeSpan.FromSeconds(seconds), EstimateAnswerEmailPolicy.WaitAfter(attempt));
    }

    private (ClaimedEstimateEvent Claimed, EstimateAnswerEmailData Data) Claim(int attempt, EstimateEventType type, string to = Owner)
    {
        var data = EstimateAnswerEmailTests.Data(type, type == EstimateEventType.EstimateNotApproved ? Comment : null, to: to);
        var claimed = new ClaimedEstimateEvent(data.EventId, attempt);
        _outbox.ClaimDueAsync(Now, Arg.Any<CancellationToken>()).Returns([claimed]);
        _outbox.FindAsync(data.EventId, Arg.Any<CancellationToken>()).Returns(data);
        return (claimed, data);
    }

    private SendEstimateAnswerEmailsHandler Handler(Func<EmailMessage, Exception?> fail, Action<CancellationToken>? onSend = null)
    {
        var sender = Substitute.For<IEmailSender>();
        sender.SendAsync(Arg.Any<EmailMessage>(), Arg.Any<CancellationToken>()).Returns(call =>
        {
            var message = call.Arg<EmailMessage>();
            onSend?.Invoke(call.Arg<CancellationToken>());
            if (fail(message) is { } exception)
            {
                return Task.FromException(exception);
            }

            _sent.Add(message);
            return Task.CompletedTask;
        });
        return new SendEstimateAnswerEmailsHandler(_outbox, sender, new FixedTimeProvider(Now), _logger);
    }

    private async Task AssertNoOtherMarkAsync(int sent, int retry, int failed)
    {
        await _outbox.Received(sent).MarkSentAsync(Arg.Any<ClaimedEstimateEvent>(), Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>());
        await _outbox.Received(retry).MarkRetryAsync(Arg.Any<ClaimedEstimateEvent>(), Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>());
        await _outbox.Received(failed).MarkFailedAsync(Arg.Any<ClaimedEstimateEvent>(), Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>());
    }

    // "Now" stays fixed, while every timer (so the send timeout) fires at once.
    private sealed class ImmediateTimersTimeProvider(DateTimeOffset utcNow) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => utcNow;

        public override ITimer CreateTimer(TimerCallback callback, object? state, TimeSpan dueTime, TimeSpan period) =>
            System.CreateTimer(callback, state, TimeSpan.FromMilliseconds(1), period);
    }

    // The ids are there; the address, the comment and the Customer name never are, not even from an exception's message.
    private void AssertLogHasIdsOnly(EstimateAnswerEmailData data)
    {
        Assert.Contains(data.EventId.ToString(), _logger.Text, StringComparison.Ordinal);
        Assert.Contains(data.EstimateId.ToString(), _logger.Text, StringComparison.Ordinal);
        foreach (var secret in new[] { Owner, "example.com", Comment, "Linda Brown" })
        {
            Assert.DoesNotContain(secret, _logger.Text, StringComparison.Ordinal);
        }
    }
}