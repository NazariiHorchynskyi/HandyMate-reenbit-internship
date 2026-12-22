using NSubstitute;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Estimates.CreateEstimate;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Tests.Estimates.CreateEstimate;

/// <summary>
/// The live-update hint of a new Estimate (Story 6.7, live updates T3, section 2): one <c>DocumentChanged</c> <c>Created</c> with
/// version 0 to the saved Estimate's Provider after the save, also when the read back fails; nothing for a refused create, a save
/// refused because the Job has an Estimate now, or a lost save.
/// </summary>
public sealed partial class CreateEstimateCommandHandlerTests
{
    [Fact]
    public async Task A_saved_Estimate_sends_one_DocumentChanged_Created_with_version_0()
    {
        await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        var estimate = Assert.Single(_added);
        await _realtime.Received(1).DocumentChangedAsync(
            new RealtimeDocumentChange(RealtimeDocumentKind.Estimate, estimate.Id, _job.Id, _provider.Id, DocumentChange.Created, 0),
            Arg.Any<CancellationToken>());
        Assert.Single(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_saved_Estimate_sends_Created_even_when_the_read_back_fails()
    {
        _reader.GetAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns<EstimateDetails?>(_ => throw new OperationCanceledException());

        await Assert.ThrowsAsync<OperationCanceledException>(
            () => _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), [Valve]), CancellationToken.None));

        await _realtime.Received(1).DocumentChangedAsync(
            Arg.Is<RealtimeDocumentChange>(change => change.Change == DocumentChange.Created), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_refused_create_sends_nothing()
    {
        _jobStatus = JobStatus.Canceled;
        await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);
        _jobStatus = JobStatus.Active;
        _jobHasEstimate = true;
        await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);
        _jobHasEstimate = false;
        await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), []), CancellationToken.None);

        Assert.Empty(_realtime.ReceivedCalls());
    }

    [Theory]
    [InlineData(EstimateSaveResult.AlreadyExists)]
    [InlineData(EstimateSaveResult.ChangedElsewhere)]
    public async Task A_save_that_did_not_save_sends_nothing(EstimateSaveResult save)
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(save);

        await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        Assert.Empty(_realtime.ReceivedCalls());
    }
}