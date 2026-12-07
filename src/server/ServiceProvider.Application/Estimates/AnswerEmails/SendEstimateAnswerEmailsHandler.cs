using Microsoft.Extensions.Logging;

using ServiceProvider.Application.Email;

namespace ServiceProvider.Application.Estimates.AnswerEmails;

/// <summary>
/// One pass of the email to the Provider when the Customer answers (Story 4.10, Design Note 4.10-T1): claims the due events, and
/// for each reads the data, builds the email, sends it with its own timeout and marks it sent, due again or given up; a read or
/// mark that throws is logged and the pass goes on with the next event. Logs only
/// event and Estimate ids, the try and the failure kind.
/// </summary>
public sealed partial class SendEstimateAnswerEmailsHandler(
    IEstimateAnswerEmailOutbox outbox,
    IEmailSender emailSender,
    TimeProvider timeProvider,
    ILogger<SendEstimateAnswerEmailsHandler> logger)
{
    /// <summary>The event names are the keys for alerts and metrics; do not rename them.</summary>
    public const string SentEventName = "EstimateAnswerEmailSent";

    /// <inheritdoc cref="SentEventName"/>
    public const string SendFailedEventName = "EstimateAnswerEmailSendFailed";

    /// <inheritdoc cref="SentEventName"/>
    public const string GaveUpEventName = "EstimateAnswerEmailGaveUp";

    /// <inheritdoc cref="SentEventName"/>
    public const string NothingToSendEventName = "EstimateAnswerEmailNothingToSend";

    /// <inheritdoc cref="SentEventName"/>
    public const string EventFailedEventName = "EstimateAnswerEmailEventFailed";

    /// <summary>Runs one pass; returns how many events it claimed.</summary>
    /// <param name="stoppingToken">Stops claiming and moving to the next event; a send already running finishes on its own timeout.</param>
    public async Task<int> HandleAsync(CancellationToken stoppingToken)
    {
        var claimed = await outbox.ClaimDueAsync(timeProvider.GetUtcNow(), stoppingToken);

        foreach (var claim in claimed)
        {
            // The rest stay claimed until their lease ends, then the next start sends them.
            if (stoppingToken.IsCancellationRequested)
            {
                break;
            }

            try
            {
                await HandleOneAsync(claim, stoppingToken);
            }
            catch (Exception exception) when (!IsStopping(exception, stoppingToken))
            {
                // A read or a mark failed (the database may be down): the next events still get their try. An event whose mark
                // failed after a send is sent again after its lease (accepted in the Design Note). Only the type is logged.
                LogEventFailed(logger, claim.EventId, claim.Attempt, exception.GetType().Name);
            }
        }

        return claimed.Count;
    }

    private async Task HandleOneAsync(ClaimedEstimateEvent claim, CancellationToken stoppingToken)
    {
        var data = await outbox.FindAsync(claim.EventId, stoppingToken);
        if (data is null)
        {
            // The Estimate was deleted, the account has no email, or the event's Provider is not its Estimate's: nothing to send.
            // No mark: the try is used up, and after the last one the event is never claimed again.
            LogNothingToSend(logger, claim.EventId);
            return;
        }

        var failure = await SendAsync(data, stoppingToken);

        // The mark runs to the end even while the app stops, so a sent email is not sent again.
        if (failure is null)
        {
            await outbox.MarkSentAsync(claim, timeProvider.GetUtcNow(), CancellationToken.None);
            LogSent(logger, data.EventId, data.EstimateId, claim.Attempt);
        }
        else if (claim.Attempt < EstimateAnswerEmailPolicy.MaxTries)
        {
            var dueAt = timeProvider.GetUtcNow().Add(EstimateAnswerEmailPolicy.WaitAfter(claim.Attempt));
            await outbox.MarkRetryAsync(claim, dueAt, CancellationToken.None);
            LogSendFailed(logger, data.EventId, data.EstimateId, claim.Attempt, failure);
        }
        else
        {
            await outbox.MarkFailedAsync(claim, timeProvider.GetUtcNow(), CancellationToken.None);
            LogGaveUp(logger, data.EventId, data.EstimateId, claim.Attempt, failure);
        }
    }

    // Returns null when the provider accepted the email, otherwise the failure kind (never an exception message: it may hold
    // the address or the comment).
    private async Task<string?> SendAsync(EstimateAnswerEmailData data, CancellationToken stoppingToken)
    {
        // Its own timeout, not linked to the stopping token: a graceful stop lets a running send finish.
        using var timeout = new CancellationTokenSource(EstimateAnswerEmailPolicy.SendTimeout, timeProvider);
        try
        {
            await emailSender.SendAsync(EstimateAnswerEmail.Create(data), timeout.Token);
            return null;
        }
        catch (EmailSendException exception)
        {
            return exception.Failure.ToString();
        }
        catch (Exception exception) when (!IsStopping(exception, stoppingToken))
        {
            // Anything else is a failed try too (a timeout included); only its type is logged.
            return exception.GetType().Name;
        }
    }

    // A cancellation by the app's own stopping token: not a failed try. It leaves the pass, and the lease brings the event back
    // after a restart. Any other cancellation (the send timeout, a client's own timeout) is a failed try.
    private static bool IsStopping(Exception exception, CancellationToken stoppingToken) =>
        exception is OperationCanceledException canceled && stoppingToken.CanBeCanceled && canceled.CancellationToken == stoppingToken;

    [LoggerMessage(
        EventId = 2306,
        EventName = EventFailedEventName,
        Level = LogLevel.Error,
        Message = "The answer email of event {EventId} failed outside the send on try {Attempt} ({Failure}); the pass goes on with the next event.")]
    private static partial void LogEventFailed(ILogger logger, Guid eventId, int attempt, string failure);

    [LoggerMessage(
        EventId = 2305,
        EventName = NothingToSendEventName,
        Level = LogLevel.Warning,
        Message = "The answer email of event {EventId} has nothing to send (its Estimate, account email or Provider match is missing).")]
    private static partial void LogNothingToSend(ILogger logger, Guid eventId);

    [LoggerMessage(
        EventId = 2301,
        EventName = SentEventName,
        Level = LogLevel.Information,
        Message = "The answer email of event {EventId} (Estimate {EstimateId}) was sent on try {Attempt}.")]
    private static partial void LogSent(ILogger logger, Guid eventId, Guid estimateId, int attempt);

    [LoggerMessage(
        EventId = 2302,
        EventName = SendFailedEventName,
        Level = LogLevel.Warning,
        Message = "The answer email of event {EventId} (Estimate {EstimateId}) failed on try {Attempt} ({Failure}); it will be tried again.")]
    private static partial void LogSendFailed(ILogger logger, Guid eventId, Guid estimateId, int attempt, string failure);

    [LoggerMessage(
        EventId = 2303,
        EventName = GaveUpEventName,
        Level = LogLevel.Error,
        Message = "Gave up on the answer email of event {EventId} (Estimate {EstimateId}) after try {Attempt} ({Failure}).")]
    private static partial void LogGaveUp(ILogger logger, Guid eventId, Guid estimateId, int attempt, string failure);
}