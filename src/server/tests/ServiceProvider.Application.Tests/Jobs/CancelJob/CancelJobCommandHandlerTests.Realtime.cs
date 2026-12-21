using NSubstitute;

using ServiceProvider.Application.Jobs;
using ServiceProvider.Application.Jobs.CancelJob;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Application.Tests.TestSupport;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Tests.Jobs.CancelJob;

/// <summary>
/// The live-update hints of Cancel job (Story 6.7, live updates T1 and T3, section 2): after the save, one <c>DocumentChanged</c> for each
/// document whose version the cancel raised; nothing for a refused cancel (a Completed Job, whose Invoice is Paid) or a lost save.
/// </summary>
public sealed partial class CancelJobCommandHandlerTests
{
    [Fact]
    public async Task A_saved_cancel_sends_one_DocumentChanged_for_the_Estimate_and_one_for_the_Pending_Invoice()
    {
        var (job, estimate, invoice) = JobWithDocuments.WithApprovedEstimateAndInvoice(UtcNow.AddDays(-1));
        Found(job);

        await _handler.HandleAsync(new CancelJobCommand(job.Id, job.Version), CancellationToken.None);

        await _realtime.Received(1).DocumentChangedAsync(
            new RealtimeDocumentChange(RealtimeDocumentKind.Estimate, estimate.Id, estimate.JobId, estimate.ProviderId, DocumentChange.Canceled, estimate.Version),
            Arg.Any<CancellationToken>());
        await _realtime.Received(1).DocumentChangedAsync(
            new RealtimeDocumentChange(RealtimeDocumentKind.Invoice, invoice.Id, invoice.JobId, invoice.ProviderId, DocumentChange.Canceled, invoice.Version),
            Arg.Any<CancellationToken>());
        Assert.Equal(2, _realtime.ReceivedCalls().Count());
    }

    // A Paid Invoice completes its Job, so a Job with a Paid Invoice is never Active: its cancel is refused before any save.
    [Fact]
    public async Task A_refused_cancel_of_a_Completed_Job_with_its_Paid_Invoice_sends_nothing()
    {
        var (job, _, _) = JobWithDocuments.CompletedWithPaidInvoice(UtcNow.AddDays(-1));
        Found(job);

        var result = await _handler.HandleAsync(new CancelJobCommand(job.Id, job.Version), CancellationToken.None);

        Assert.Equal(JobChangeStatus.Invalid, result.Status);
        await _repository.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
        Assert.Empty(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_saved_cancel_of_a_Job_without_documents_sends_nothing()
    {
        Given(Nov26Visit);
        ReadBack();

        await _handler.HandleAsync(new CancelJobCommand(_job.Id, Version: 0), CancellationToken.None);

        Assert.Empty(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_stale_version_is_refused_before_the_save_and_sends_nothing()
    {
        var (job, _, _) = JobWithDocuments.WithApprovedEstimateAndInvoice(UtcNow.AddDays(-1));
        Found(job);

        var result = await _handler.HandleAsync(new CancelJobCommand(job.Id, job.Version + 1), CancellationToken.None);

        Assert.Equal(JobChangeStatus.ChangedElsewhere, result.Status);
        await _repository.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
        Assert.Empty(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_lost_save_sends_nothing()
    {
        var (job, _, _) = JobWithDocuments.WithApprovedEstimateAndInvoice(UtcNow.AddDays(-1));
        Found(job);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(false);

        var result = await _handler.HandleAsync(new CancelJobCommand(job.Id, job.Version), CancellationToken.None);

        Assert.Equal(JobChangeStatus.ChangedElsewhere, result.Status);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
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