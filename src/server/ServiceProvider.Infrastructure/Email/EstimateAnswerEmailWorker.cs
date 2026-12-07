using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

using ServiceProvider.Application.Estimates.AnswerEmails;

namespace ServiceProvider.Infrastructure.Email;

/// <summary>
/// Sends the Provider an email when the Customer answers (Story 4.10, Design Note 4.10-T1, decision 1): every
/// <see cref="EstimateAnswerEmailOptions.PollInterval"/> it runs one pass of
/// <see cref="SendEstimateAnswerEmailsHandler"/> in a new DI scope. A pass that throws is
/// logged with the exception type only; the worker never stops the API.
/// </summary>
public sealed partial class EstimateAnswerEmailWorker(
    IServiceScopeFactory scopeFactory,
    TimeProvider timeProvider,
    IOptions<EstimateAnswerEmailOptions> options,
    ILogger<EstimateAnswerEmailWorker> logger) : BackgroundService
{
    /// <summary>The event name is the key for alerts and metrics; do not rename it.</summary>
    public const string PassFailedEventName = "EstimateAnswerEmailPassFailed";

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
            var handler = scope.ServiceProvider.GetRequiredService<SendEstimateAnswerEmailsHandler>();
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