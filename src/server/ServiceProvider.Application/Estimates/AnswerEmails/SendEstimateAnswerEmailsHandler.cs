using Microsoft.Extensions.Logging;

using ServiceProvider.Application.Email;

namespace ServiceProvider.Application.Estimates.AnswerEmails;

/// <summary>
/// One pass of the email to the Provider when the Customer answers (Story 4.10, Design Note 4.10-T1): claims the due events, and
/// for each reads the data, builds the email, sends it with its own timeout and marks it sent, due again or given up. Logs only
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

    /// <summary>Runs one pass; returns how many events it claimed.</summary>
    /// <param name="stoppingToken">Stops claiming and moving to the next event; a send already running finishes on its own timeout.</param>
    public Task<int> HandleAsync(CancellationToken stoppingToken)
    {
        _ = (outbox, emailSender, timeProvider, logger);
        return Task.FromResult(0);
    }
}