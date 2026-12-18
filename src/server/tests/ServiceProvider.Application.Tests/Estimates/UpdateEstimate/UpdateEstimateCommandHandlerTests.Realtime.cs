using NSubstitute;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Estimates.UpdateEstimate;
using ServiceProvider.Application.Realtime;

namespace ServiceProvider.Application.Tests.Estimates.UpdateEstimate;

/// <summary>
/// The live-update hint of an edit (Story 6.7, live updates T1, section 2): one <c>VersionChanged</c> with the saved version after
/// the save; nothing for a refused edit or a lost save.
/// </summary>
public sealed partial class UpdateEstimateCommandHandlerTests
{
    [Fact]
    public async Task A_saved_edit_sends_one_VersionChanged_with_the_saved_version()
    {
        await _handler.HandleAsync(new UpdateEstimateCommand(Guid.NewGuid(), [Labor, Valve], 0), CancellationToken.None);

        await _realtime.Received(1).VersionChangedAsync(RealtimeDocumentKind.Estimate, _estimate.Id, 1, Arg.Any<CancellationToken>());
        Assert.Single(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_saved_edit_sends_VersionChanged_even_when_the_read_back_fails()
    {
        _reader.GetAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns<EstimateDetails?>(_ => throw new OperationCanceledException());

        await Assert.ThrowsAsync<OperationCanceledException>(
            () => _handler.HandleAsync(new UpdateEstimateCommand(Guid.NewGuid(), [Labor, Valve], 0), CancellationToken.None));

        await _realtime.Received(1).VersionChangedAsync(RealtimeDocumentKind.Estimate, _estimate.Id, 1, Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_refused_edit_sends_nothing()
    {
        await _handler.HandleAsync(new UpdateEstimateCommand(Guid.NewGuid(), [Labor, Valve], 5), CancellationToken.None);
        await _handler.HandleAsync(new UpdateEstimateCommand(Guid.NewGuid(), [], 0), CancellationToken.None);
        _canceled = true;
        await _handler.HandleAsync(new UpdateEstimateCommand(Guid.NewGuid(), [Labor, Valve], 1), CancellationToken.None);

        Assert.Empty(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_lost_save_sends_nothing()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(EstimateSaveResult.ChangedElsewhere);

        await _handler.HandleAsync(new UpdateEstimateCommand(Guid.NewGuid(), [Labor, Valve], 0), CancellationToken.None);

        Assert.Empty(_realtime.ReceivedCalls());
    }
}