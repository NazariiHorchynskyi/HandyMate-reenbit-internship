using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

using NSubstitute;

using ServiceProvider.Application.Email;
using ServiceProvider.Application.Estimates.AnswerEmails;
using ServiceProvider.Infrastructure.Email;

namespace ServiceProvider.Infrastructure.Tests.Email;

/// <summary>
/// The worker of the email to the Provider when the Customer answers (Design Note 4.10-T1, decisions 1 and 7), with a fake
/// outbox: it runs a pass every poll interval, a pass that throws is logged by its type only and the next one still runs, and
/// it does nothing when turned off. The sending itself is tested on SQL Server in <c>EstimateAnswerEmailOutboxTests</c>.
/// </summary>
public sealed class EstimateAnswerEmailWorkerTests
{
    private static readonly TimeSpan Timeout = TimeSpan.FromSeconds(10);

    private readonly IEstimateAnswerEmailOutbox _outbox = Substitute.For<IEstimateAnswerEmailOutbox>();
    private readonly ListLogger<EstimateAnswerEmailWorker> _logger = new();

    [Fact]
    public async Task A_pass_that_throws_is_logged_by_its_type_only_and_the_next_pass_still_runs()
    {
        var calls = 0;
        var secondPass = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        _outbox.ClaimDueAsync(Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>()).Returns(_ =>
        {
            if (Interlocked.Increment(ref calls) == 1)
            {
                throw new InvalidOperationException("The database is down for owner@example.com");
            }

            secondPass.TrySetResult();
            return Task.FromResult<IReadOnlyList<ClaimedEstimateEvent>>([]);
        });
        using var services = Services();
        using var worker = Worker(services, enabled: true);

        await worker.StartAsync(CancellationToken.None);
        await secondPass.Task.WaitAsync(Timeout);
        await worker.StopAsync(CancellationToken.None);

        Assert.Contains(nameof(InvalidOperationException), _logger.Text, StringComparison.Ordinal);
        Assert.DoesNotContain("owner@example.com", _logger.Text, StringComparison.Ordinal);
        Assert.DoesNotContain("database is down", _logger.Text, StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_worker_turned_off_runs_no_pass()
    {
        using var services = Services();
        using var worker = Worker(services, enabled: false);

        await worker.StartAsync(CancellationToken.None);
        await Task.Delay(300);
        await worker.StopAsync(CancellationToken.None);

        await _outbox.DidNotReceive().ClaimDueAsync(Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_worker_turned_on_claims_every_poll_interval()
    {
        var passes = 0;
        var thirdPass = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        _outbox.ClaimDueAsync(Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>()).Returns(_ =>
        {
            if (Interlocked.Increment(ref passes) == 3)
            {
                thirdPass.TrySetResult();
            }

            return Task.FromResult<IReadOnlyList<ClaimedEstimateEvent>>([]);
        });
        using var services = Services();
        using var worker = Worker(services, enabled: true);

        await worker.StartAsync(CancellationToken.None);
        await thirdPass.Task.WaitAsync(Timeout);
        await worker.StopAsync(CancellationToken.None);
    }

    private Microsoft.Extensions.DependencyInjection.ServiceProvider Services() => new ServiceCollection()
        .AddSingleton(_outbox)
        .AddSingleton(Substitute.For<IEmailSender>())
        .AddSingleton(TimeProvider.System)
        .AddSingleton<ILogger<SendEstimateAnswerEmailsHandler>>(new ListLogger<SendEstimateAnswerEmailsHandler>())
        .AddScoped<SendEstimateAnswerEmailsHandler>()
        .BuildServiceProvider();

    private EstimateAnswerEmailWorker Worker(IServiceProvider services, bool enabled) => new(
        services.GetRequiredService<IServiceScopeFactory>(),
        TimeProvider.System,
        Options.Create(new EstimateAnswerEmailOptions { Enabled = enabled, PollInterval = TimeSpan.FromMilliseconds(50) }),
        _logger);
}