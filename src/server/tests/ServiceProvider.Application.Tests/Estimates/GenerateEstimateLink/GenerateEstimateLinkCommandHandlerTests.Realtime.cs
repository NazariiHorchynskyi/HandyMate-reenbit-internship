using NSubstitute;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Estimates.GenerateEstimateLink;
using ServiceProvider.Application.Realtime;

namespace ServiceProvider.Application.Tests.Estimates.GenerateEstimateLink;

/// <summary>
/// The live-update hint of Generate link (Story 6.7, live updates T3, section 2, decision 7): one <c>DocumentChanged</c>
/// <c>LinkGenerated</c> with the version unchanged, only after a save; nothing when the link already works (nothing is saved), for a
/// refused Generate or a lost save (a double tap: the other tap sent it).
/// </summary>
public sealed partial class GenerateEstimateLinkCommandHandlerTests
{
    [Fact]
    public async Task A_saved_link_sends_one_DocumentChanged_LinkGenerated_with_the_version_unchanged()
    {
        await _handler.HandleAsync(new GenerateEstimateLinkCommand(_estimate!.Id), CancellationToken.None);

        await _realtime.Received(1).DocumentChangedAsync(
            new RealtimeDocumentChange(
                RealtimeDocumentKind.Estimate, _estimate.Id, _estimate.JobId, _estimate.ProviderId, DocumentChange.LinkGenerated, 0),
            Arg.Any<CancellationToken>());
        Assert.Single(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_link_that_already_works_sends_nothing()
    {
        _estimate!.GenerateLink(UtcNow.AddDays(-1));

        await _handler.HandleAsync(new GenerateEstimateLinkCommand(_estimate.Id), CancellationToken.None);

        Assert.Empty(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_refused_Generate_or_a_lost_save_sends_nothing()
    {
        _estimate = null;
        await _handler.HandleAsync(new GenerateEstimateLinkCommand(Guid.NewGuid()), CancellationToken.None);
        _estimate = NewDraft();
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(EstimateSaveResult.ChangedElsewhere);
        await _handler.HandleAsync(new GenerateEstimateLinkCommand(_estimate.Id), CancellationToken.None);

        Assert.Empty(_realtime.ReceivedCalls());
    }
}