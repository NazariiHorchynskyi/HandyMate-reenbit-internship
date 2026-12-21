using NSubstitute;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Estimates.ReviseEstimate;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Application.Tests.Estimates.ReviseEstimate;

/// <summary>
/// The live-update hint of a revise (Story 6.7, live updates T1 and T3, section 2): one <c>DocumentChanged</c> with the saved version after
/// the save; nothing for a refused revise (a lost save: <c>A_save_that_lost_a_race_is_changed_elsewhere_and_is_not_repeated_or_read_back</c>).
/// </summary>
public sealed partial class ReviseEstimateCommandHandlerTests
{
    [Fact]
    public async Task A_saved_revise_sends_one_DocumentChanged_with_the_saved_version()
    {
        await _handler.HandleAsync(new ReviseEstimateCommand(Guid.NewGuid(), [Labor, Valve], 1), CancellationToken.None);

        await _realtime.Received(1).DocumentChangedAsync(
            new RealtimeDocumentChange(RealtimeDocumentKind.Estimate, _estimate.Id, _estimate.JobId, _estimate.ProviderId, DocumentChange.Revised, 2),
            Arg.Any<CancellationToken>());
        Assert.Single(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_saved_revise_sends_DocumentChanged_even_when_the_read_back_fails()
    {
        _reader.GetAsync(Arg.Any<Guid>(), Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>())
            .Returns<EstimateDetails?>(_ => throw new OperationCanceledException());

        await Assert.ThrowsAsync<OperationCanceledException>(
            () => _handler.HandleAsync(new ReviseEstimateCommand(Guid.NewGuid(), [Labor, Valve], 1), CancellationToken.None));

        await _realtime.Received(1).DocumentChangedAsync(
            new RealtimeDocumentChange(RealtimeDocumentKind.Estimate, _estimate.Id, _estimate.JobId, _estimate.ProviderId, DocumentChange.Revised, 2),
            Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_refused_revise_sends_nothing()
    {
        await _handler.HandleAsync(new ReviseEstimateCommand(Guid.NewGuid(), [Labor, Valve], 0), CancellationToken.None);
        await _handler.HandleAsync(new ReviseEstimateCommand(Guid.NewGuid(), [], 1), CancellationToken.None);
        _status = EstimateStatus.Approved;
        await _handler.HandleAsync(new ReviseEstimateCommand(Guid.NewGuid(), [Labor, Valve], 1), CancellationToken.None);

        Assert.Empty(_realtime.ReceivedCalls());
    }
}