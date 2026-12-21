using NSubstitute;

using ServiceProvider.Application.Jobs.MoveToActive;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Application.Tests.TestSupport;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Tests.Jobs.MoveToActive;

/// <summary>
/// The live-update hints of Move to Active (Story 6.7, live updates T1 and T3, section 2): after the save, one <c>DocumentChanged</c> for
/// each document whose version it raised; nothing for a refused move or a lost save. A document whose version stays sends nothing
/// (<c>JobDocumentVersionsTests</c>).
/// </summary>
public sealed partial class MoveToActiveCommandHandlerTests
{
    [Fact]
    public async Task A_saved_move_sends_one_DocumentChanged_for_the_Estimate_and_one_for_the_Invoice()
    {
        var (job, estimate, invoice) = JobWithDocuments.WithApprovedEstimateAndInvoice(UtcNow.AddDays(-1));
        job.Cancel(CanceledDay);
        Found(job);

        await _handler.HandleAsync(new MoveToActiveCommand(job.Id, job.Version), CancellationToken.None);

        await _realtime.Received(1).DocumentChangedAsync(
            new RealtimeDocumentChange(RealtimeDocumentKind.Estimate, estimate.Id, estimate.JobId, estimate.ProviderId, DocumentChange.MovedToActive, estimate.Version),
            Arg.Any<CancellationToken>());
        await _realtime.Received(1).DocumentChangedAsync(
            new RealtimeDocumentChange(RealtimeDocumentKind.Invoice, invoice.Id, invoice.JobId, invoice.ProviderId, DocumentChange.MovedToActive, invoice.Version),
            Arg.Any<CancellationToken>());
        Assert.Equal(2, _realtime.ReceivedCalls().Count());
    }

    [Fact]
    public async Task A_refused_move_or_a_lost_save_sends_nothing()
    {
        var (job, _, _) = JobWithDocuments.WithApprovedEstimateAndInvoice(UtcNow.AddDays(-1));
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
        JobWithDocuments.Found(_repository, job);
        ReadBack();
    }
}