using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

using NSubstitute;

using ServiceProvider.Application.AnswerEmails;
using ServiceProvider.Application.Email;
using ServiceProvider.Infrastructure.Email;

namespace ServiceProvider.Infrastructure.Tests.Email;

/// <summary>
/// The worker of the email to the Provider when the Customer answers (Design Note 4.10-T1, decisions 1 and 7), with a fake
/// outbox: it runs a pass every poll interval, a pass that throws is logged by its type only and the next one still runs, and
/// it does nothing when turned off. The sending itself is tested on SQL Server in <c>EstimateAnswerEmailOutboxTests</c>.
/// </summary>
public sealed class AnswerEmailWorkerTests
{
    private static readonly TimeSpan Timeout = TimeSpan.FromSeconds(10);

    private readonly IAnswerEmailOutbox _outbox = Substitute.For<IAnswerEmailOutbox>();
    private readonly ListLogger<AnswerEmailWorker> _logger = new();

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
            return Task.FromResult<IReadOnlyList<ClaimedAnswerEvent>>([]);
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
    public async Task A_failed_pass_is_logged_with_the_event_name_AnswerEmailPassFailed_and_the_id_2304_the_keys_of_alerts_and_metrics()
    {
        var claimed = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        _outbox.ClaimDueAsync(Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>()).Returns<Task<IReadOnlyList<ClaimedAnswerEvent>>>(_ =>
        {
            claimed.TrySetResult();
            throw new InvalidOperationException("The database is down");
        });
        using var services = Services();
        using var worker = Worker(services, enabled: true);

        await worker.StartAsync(CancellationToken.None);
        await claimed.Task.WaitAsync(Timeout);
        await worker.StopAsync(CancellationToken.None);

        // The worker serves both kinds, so the name has no document in it; it replaced EstimateAnswerEmailPassFailed in Story 5.10.
        Assert.Equal("AnswerEmailPassFailed", AnswerEmailWorker.PassFailedEventName);
        Assert.Contains(new EventId(2304, "AnswerEmailPassFailed"), _logger.EventIds);
    }

    [Fact]
    public async Task A_failing_pass_of_one_kind_does_not_skip_the_pass_of_the_other_kind_in_the_same_tick()
    {
        var estimateOutbox = Substitute.For<IAnswerEmailOutbox>();
        estimateOutbox.Kind.Returns(AnswerEmailKind.Estimate);
        estimateOutbox.ClaimDueAsync(Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>())
            .Returns<Task<IReadOnlyList<ClaimedAnswerEvent>>>(_ => throw new InvalidOperationException("The EstimateEvents table is unreachable"));
        var invoiceClaimed = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var invoiceOutbox = Substitute.For<IAnswerEmailOutbox>();
        invoiceOutbox.Kind.Returns(AnswerEmailKind.Invoice);
        invoiceOutbox.ClaimDueAsync(Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>()).Returns(_ =>
        {
            invoiceClaimed.TrySetResult();
            return Task.FromResult<IReadOnlyList<ClaimedAnswerEvent>>([]);
        });
        using var services = new ServiceCollection()
            .AddSingleton(estimateOutbox)
            .AddSingleton(invoiceOutbox)
            .AddSingleton(Substitute.For<IEmailSender>())
            .AddSingleton(TimeProvider.System)
            .AddSingleton<ILogger<SendAnswerEmailsHandler>>(new ListLogger<SendAnswerEmailsHandler>())
            .BuildServiceProvider();
        using var worker = Worker(services, enabled: true);

        await worker.StartAsync(CancellationToken.None);
        await invoiceClaimed.Task.WaitAsync(Timeout);
        await worker.StopAsync(CancellationToken.None);

        await estimateOutbox.Received().ClaimDueAsync(Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>());
        Assert.Contains(nameof(InvalidOperationException), _logger.Text, StringComparison.Ordinal);
        Assert.DoesNotContain("unreachable", _logger.Text, StringComparison.Ordinal);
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

            return Task.FromResult<IReadOnlyList<ClaimedAnswerEvent>>([]);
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
        .AddSingleton<ILogger<SendAnswerEmailsHandler>>(new ListLogger<SendAnswerEmailsHandler>())
        .BuildServiceProvider();

    private AnswerEmailWorker Worker(IServiceProvider services, bool enabled) => new(
        services.GetRequiredService<IServiceScopeFactory>(),
        TimeProvider.System,
        Options.Create(new AnswerEmailOptions { Enabled = enabled, PollInterval = TimeSpan.FromMilliseconds(50) }),
        _logger);
}