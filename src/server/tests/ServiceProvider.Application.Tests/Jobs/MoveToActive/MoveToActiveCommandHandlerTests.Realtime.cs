using NSubstitute;

using ServiceProvider.Application.Jobs.MoveToActive;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Tests.Jobs.MoveToActive;

/// <summary>
/// The live-update hints of Move to Active (Story 6.7, live updates T1, section 2): after the save, one <c>VersionChanged</c> for
/// each document whose version it raised (a Paid Invoice keeps its own); nothing for a refused move or a lost save.
/// </summary>
public sealed partial class MoveToActiveCommandHandlerTests
{
    [Fact]
    public async Task A_saved_move_sends_one_VersionChanged_for_the_Estimate_and_one_for_the_Invoice()
    {
        var (job, estimate, invoice) = JobWithDocuments.WithApprovedEstimateAndInvoice(UtcNow.AddDays(-1), paid: false);
        job.Cancel(CanceledDay);
        Found(job);

        await _handler.HandleAsync(new MoveToActiveCommand(job.Id, job.Version), CancellationToken.None);

        await _realtime.Received(1).VersionChangedAsync(RealtimeDocumentKind.Estimate, estimate.Id, estimate.Version, Arg.Any<CancellationToken>());
        await _realtime.Received(1).VersionChangedAsync(RealtimeDocumentKind.Invoice, invoice.Id, invoice.Version, Arg.Any<CancellationToken>());
        Assert.Equal(2, _realtime.ReceivedCalls().Count());
    }

    [Fact]
    public async Task A_saved_move_sends_nothing_for_a_Paid_Invoice()
    {
        var (job, estimate, _) = JobWithDocuments.WithApprovedEstimateAndInvoice(UtcNow.AddDays(-1), paid: true);
        job.Cancel(CanceledDay);
        Found(job);

        await _handler.HandleAsync(new MoveToActiveCommand(job.Id, job.Version), CancellationToken.None);

        await _realtime.Received(1).VersionChangedAsync(RealtimeDocumentKind.Estimate, estimate.Id, estimate.Version, Arg.Any<CancellationToken>());
        Assert.Single(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_refused_move_or_a_lost_save_sends_nothing()
    {
        var (job, _, _) = JobWithDocuments.WithApprovedEstimateAndInvoice(UtcNow.AddDays(-1), paid: false);
        Found(job);

        await _handler.HandleAsync(new MoveToActiveCommand(job.Id, job.Version), CancellationToken.None);
        job.Cancel(CanceledDay);
        await _handler.HandleAsync(new MoveToActiveCommand(job.Id, job.Version + 1), CancellationToken.None);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(false);
        await _handler.HandleAsync(new MoveToActiveCommand(job.Id, job.Version), CancellationToken.None);

        Assert.Empty(_realtime.ReceivedCalls());
    }

    // The repository finds this Job, and its read back after the save answers.
    private void Found(Job job)
    {
        _job = job;
        _repository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(call => call.Arg<Guid>() == job.Id ? job : null);
        ReadBack();
    }
}