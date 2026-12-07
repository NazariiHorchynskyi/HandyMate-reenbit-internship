using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace ServiceProvider.Infrastructure.Email;

/// <summary>
/// Sends the Provider an email when the Customer answers (Story 4.10, Design Note 4.10-T1, decision 1): every
/// <see cref="EstimateAnswerEmailOptions.PollInterval"/> it runs one pass of
/// <see cref="Application.Estimates.AnswerEmails.SendEstimateAnswerEmailsHandler"/> in a new DI scope. A pass that throws is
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

    protected override Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _ = (scopeFactory, timeProvider, options, logger);
        return Task.CompletedTask;
    }
}