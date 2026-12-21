using NSubstitute;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Estimates.DeleteEstimate;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Application.Tests.Estimates.DeleteEstimate;

/// <summary>
/// The live-update hint of a delete (Story 6.7, live updates T1, section 2): one <c>VersionChanged</c> with no version after the
/// save; nothing for a refused delete (a lost save sends nothing either, whether the Estimate is gone by then, as another save sent
/// it, or still there: <c>A_lost_save_is_deleted_when_the_Estimate_is_gone_by_then</c>,
/// <c>A_lost_save_is_changed_elsewhere_when_the_Estimate_is_still_there</c>).
/// </summary>
public sealed partial class DeleteEstimateCommandHandlerTests
{
    [Fact]
    public async Task A_saved_delete_sends_one_VersionChanged_with_no_version()
    {
        await _handler.HandleAsync(new DeleteEstimateCommand(Guid.NewGuid(), 0), CancellationToken.None);

        await _realtime.Received(1).VersionChangedAsync(RealtimeDocumentKind.Estimate, _estimate.Id, null, Arg.Any<CancellationToken>());
        Assert.Single(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_refused_delete_sends_nothing()
    {
        _canceled = true;

        await _handler.HandleAsync(new DeleteEstimateCommand(Guid.NewGuid(), 1), CancellationToken.None);
        await _handler.HandleAsync(new DeleteEstimateCommand(Guid.NewGuid(), 0), CancellationToken.None);

        Assert.Empty(_realtime.ReceivedCalls());
    }
}