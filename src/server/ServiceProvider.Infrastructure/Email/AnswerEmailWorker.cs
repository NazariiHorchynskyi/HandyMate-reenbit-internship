using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

using ServiceProvider.Application.AnswerEmails;

namespace ServiceProvider.Infrastructure.Email;

/// <summary>
/// Sends the Provider an email when the Customer answers (Story 4.10, Design Note 4.10-T1, decision 1; Story 5.10, Design Note
/// 5.10/5.11-T1, decision 9): every <see cref="AnswerEmailOptions.PollInterval"/> it runs, in a new DI scope, one pass of
/// <see cref="SendAnswerEmailsHandler"/> for each registered <see cref="IAnswerEmailOutbox"/> (the Estimate's, then the Invoice's).
/// A pass that throws is logged with the exception type only and does not stop the other kind's pass; the worker never stops the API.
/// </summary>
public sealed partial class AnswerEmailWorker(
    IServiceScopeFactory scopeFactory,
    TimeProvider timeProvider,
    IOptions<AnswerEmailOptions> options,
    ILogger<AnswerEmailWorker> logger) : BackgroundService
{
    /// <summary>
    /// The event name is the key for alerts and metrics (id 2304). It was <c>EstimateAnswerEmailPassFailed</c> until the worker also
    /// sent the Invoice's emails (Story 5.10), so an alert on the old name must use this one; do not rename it again.
    /// </summary>
    public const string PassFailedEventName = "AnswerEmailPassFailed";

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var settings = options.Value;
        if (!settings.Enabled)
        {
            return;
        }

        try
        {
            using var timer = new PeriodicTimer(settings.PollInterval, timeProvider);

            // The first pass at once: an event left unsent by the last run is sent at the start.
            do
            {
                await RunPassAsync(stoppingToken);
            }
            while (await timer.WaitForNextTickAsync(stoppingToken));
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // The app is stopping; a claimed event that was not marked comes back when its lease ends.
        }
    }

    private async Task RunPassAsync(CancellationToken stoppingToken)
    {
        try
        {
            await using var scope = scopeFactory.CreateAsyncScope();
            foreach (var outbox in scope.ServiceProvider.GetServices<IAnswerEmailOutbox>())
            {
                await RunOutboxPassAsync(scope.ServiceProvider, outbox, stoppingToken);
            }
        }
        catch (Exception exception) when (exception is not OperationCanceledException || !stoppingToken.IsCancellationRequested)
        {
            // The scope could not be made: the next tick tries again. Only the type: the message may hold an address or a comment.
            LogPassFailed(logger, exception.GetType().Name);
        }
    }

    // One handler per outbox, made here with the outbox it works on; a failing pass of one kind does not skip the other's.
    private async Task RunOutboxPassAsync(IServiceProvider services, IAnswerEmailOutbox outbox, CancellationToken stoppingToken)
    {
        try
        {
            var handler = ActivatorUtilities.CreateInstance<SendAnswerEmailsHandler>(services, outbox);
            await handler.HandleAsync(stoppingToken);
        }
        catch (Exception exception) when (exception is not OperationCanceledException || !stoppingToken.IsCancellationRequested)
        {
            // The database may be down: the next tick tries again. Only the type: the message may hold an address or a comment.
            LogPassFailed(logger, exception.GetType().Name);
        }
    }

    [LoggerMessage(
        EventId = 2304,
        EventName = PassFailedEventName,
        Level = LogLevel.Error,
        Message = "A pass of the answer emails failed ({Failure}); the next one runs at the next poll.")]
    private static partial void LogPassFailed(ILogger logger, string failure);
}