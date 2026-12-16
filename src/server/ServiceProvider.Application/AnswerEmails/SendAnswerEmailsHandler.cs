using Microsoft.Extensions.Logging;

using ServiceProvider.Application.Email;

namespace ServiceProvider.Application.AnswerEmails;

/// <summary>
/// One pass of the email to the Provider when the Customer answers (Story 4.10, Design Note 4.10-T1; Stories 5.9 and 5.10, Design
/// Note 5.10/5.11-T1), over one outbox (the Estimate's or the Invoice's): claims the due events, and for each reads the email, sends it with
/// its own timeout and marks it sent, due again or given up; a read or mark that throws is logged and the pass goes on with the
/// next event. Logs only event and document ids, the try and the failure kind, through the log names of the outbox's
/// <see cref="IAnswerEmailOutbox.Kind"/>: the Estimate keeps the ones it always had, the Invoice has its own.
/// </summary>
public sealed partial class SendAnswerEmailsHandler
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

    // The Invoice's names (Design Note 5.10/5.11-T1, decision 9), used by the pass over the Invoice outbox.
    /// <inheritdoc cref="SentEventName"/>
    public const string InvoiceSentEventName = "InvoiceAnswerEmailSent";

    /// <inheritdoc cref="SentEventName"/>
    public const string InvoiceSendFailedEventName = "InvoiceAnswerEmailSendFailed";

    /// <inheritdoc cref="SentEventName"/>
    public const string InvoiceGaveUpEventName = "InvoiceAnswerEmailGaveUp";

    /// <inheritdoc cref="SentEventName"/>
    public const string InvoiceNothingToSendEventName = "InvoiceAnswerEmailNothingToSend";

    /// <inheritdoc cref="SentEventName"/>
    public const string InvoiceEventFailedEventName = "InvoiceAnswerEmailEventFailed";

    private readonly IAnswerEmailOutbox _outbox;
    private readonly IEmailSender _emailSender;
    private readonly TimeProvider _timeProvider;
    private readonly ILogger<SendAnswerEmailsHandler> _logger;

    // The log of each step, chosen once by the outbox's kind: the names and ids are the keys of alerts, so each kind keeps its own.
    private readonly Action<ILogger, Guid, Guid, int> _logSent;
    private readonly Action<ILogger, Guid, Guid, int, string> _logSendFailed;
    private readonly Action<ILogger, Guid, Guid, int, string> _logGaveUp;
    private readonly Action<ILogger, Guid> _logNothingToSend;
    private readonly Action<ILogger, Guid, int, string> _logEventFailed;

    public SendAnswerEmailsHandler(
        IAnswerEmailOutbox outbox,
        IEmailSender emailSender,
        TimeProvider timeProvider,
        ILogger<SendAnswerEmailsHandler> logger)
    {
        ArgumentNullException.ThrowIfNull(outbox);

        _outbox = outbox;
        _emailSender = emailSender;
        _timeProvider = timeProvider;
        _logger = logger;

        if (outbox.Kind == AnswerEmailKind.Invoice)
        {
            _logSent = LogInvoiceSent;
            _logSendFailed = LogInvoiceSendFailed;
            _logGaveUp = LogInvoiceGaveUp;
            _logNothingToSend = LogInvoiceNothingToSend;
            _logEventFailed = LogInvoiceEventFailed;
        }
        else
        {
            _logSent = LogSent;
            _logSendFailed = LogSendFailed;
            _logGaveUp = LogGaveUp;
            _logNothingToSend = LogNothingToSend;
            _logEventFailed = LogEventFailed;
        }
    }

    /// <summary>Runs one pass; returns how many events it claimed.</summary>
    /// <param name="stoppingToken">Stops claiming and moving to the next event; a send already running finishes on its own timeout.</param>
    public async Task<int> HandleAsync(CancellationToken stoppingToken)
    {
        var claimed = await _outbox.ClaimDueAsync(_timeProvider.GetUtcNow(), stoppingToken);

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
                _logEventFailed(_logger, claim.EventId, claim.Attempt, exception.GetType().Name);
            }
        }

        return claimed.Count;
    }

    private async Task HandleOneAsync(ClaimedAnswerEvent claim, CancellationToken stoppingToken)
    {
        var email = await _outbox.FindAsync(claim.EventId, stoppingToken);
        if (email is null)
        {
            // The document was deleted, the account has no email, or the event's Provider is not its document's: nothing to send.
            // No mark: the try is used up, and after the last one the event is never claimed again.
            _logNothingToSend(_logger, claim.EventId);
            return;
        }

        var failure = await SendAsync(email, stoppingToken);

        // The mark runs to the end even while the app stops, so a sent email is not sent again.
        if (failure is null)
        {
            await _outbox.MarkSentAsync(claim, _timeProvider.GetUtcNow(), CancellationToken.None);
            _logSent(_logger, email.EventId, email.DocumentId, claim.Attempt);
        }
        else if (claim.Attempt < AnswerEmailPolicy.MaxTries)
        {
            var dueAt = _timeProvider.GetUtcNow().Add(AnswerEmailPolicy.WaitAfter(claim.Attempt));
            await _outbox.MarkRetryAsync(claim, dueAt, CancellationToken.None);
            _logSendFailed(_logger, email.EventId, email.DocumentId, claim.Attempt, failure);
        }
        else
        {
            await _outbox.MarkFailedAsync(claim, _timeProvider.GetUtcNow(), CancellationToken.None);
            _logGaveUp(_logger, email.EventId, email.DocumentId, claim.Attempt, failure);
        }
    }

    // Returns null when the provider accepted the email, otherwise the failure kind (never an exception message: it may hold
    // the address or the comment).
    private async Task<string?> SendAsync(AnswerEmailToSend email, CancellationToken stoppingToken)
    {
        // Its own timeout, not linked to the stopping token: a graceful stop lets a running send finish.
        using var timeout = new CancellationTokenSource(AnswerEmailPolicy.SendTimeout, _timeProvider);
        try
        {
            await _emailSender.SendAsync(email.Message, timeout.Token);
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

    [LoggerMessage(
        EventId = 2316,
        EventName = InvoiceEventFailedEventName,
        Level = LogLevel.Error,
        Message = "The answer email of event {EventId} failed outside the send on try {Attempt} ({Failure}); the pass goes on with the next event.")]
    private static partial void LogInvoiceEventFailed(ILogger logger, Guid eventId, int attempt, string failure);

    [LoggerMessage(
        EventId = 2315,
        EventName = InvoiceNothingToSendEventName,
        Level = LogLevel.Warning,
        Message = "The answer email of event {EventId} has nothing to send (its Invoice, account email or Provider match is missing).")]
    private static partial void LogInvoiceNothingToSend(ILogger logger, Guid eventId);

    [LoggerMessage(
        EventId = 2311,
        EventName = InvoiceSentEventName,
        Level = LogLevel.Information,
        Message = "The answer email of event {EventId} (Invoice {InvoiceId}) was sent on try {Attempt}.")]
    private static partial void LogInvoiceSent(ILogger logger, Guid eventId, Guid invoiceId, int attempt);

    [LoggerMessage(
        EventId = 2312,
        EventName = InvoiceSendFailedEventName,
        Level = LogLevel.Warning,
        Message = "The answer email of event {EventId} (Invoice {InvoiceId}) failed on try {Attempt} ({Failure}); it will be tried again.")]
    private static partial void LogInvoiceSendFailed(ILogger logger, Guid eventId, Guid invoiceId, int attempt, string failure);

    [LoggerMessage(
        EventId = 2313,
        EventName = InvoiceGaveUpEventName,
        Level = LogLevel.Error,
        Message = "Gave up on the answer email of event {EventId} (Invoice {InvoiceId}) after try {Attempt} ({Failure}).")]
    private static partial void LogInvoiceGaveUp(ILogger logger, Guid eventId, Guid invoiceId, int attempt, string failure);
}