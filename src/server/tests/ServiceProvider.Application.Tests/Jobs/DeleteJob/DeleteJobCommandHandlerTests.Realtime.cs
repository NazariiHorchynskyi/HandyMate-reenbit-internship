using NSubstitute;

using ServiceProvider.Application.Jobs.DeleteJob;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Tests.Jobs.DeleteJob;

/// <summary>
/// The live-update hints of Delete job (Story 6.7, live updates T1, section 2): after the save, one <c>VersionChanged</c> with no
/// version for the Draft Estimate or the Pending Invoice that went with the Job; nothing for a refused delete or a lost save.
/// </summary>
public sealed partial class DeleteJobCommandHandlerTests
{
    [Fact]
    public async Task A_saved_delete_sends_one_VersionChanged_with_no_version_for_its_Draft_Estimate()
    {
        var (job, estimate) = JobWithDocuments.WithDraftEstimate(UtcNow.AddDays(-1));
        Found(job);

        await _handler.HandleAsync(new DeleteJobCommand(job.Id), CancellationToken.None);

        await _realtime.Received(1).VersionChangedAsync(RealtimeDocumentKind.Estimate, estimate.Id, null, Arg.Any<CancellationToken>());
        Assert.Single(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_saved_delete_sends_one_VersionChanged_with_no_version_for_its_Pending_Invoice()
    {
        var (job, invoice) = JobWithDocuments.WithPendingInvoice(UtcNow.AddDays(-1));
        Found(job);

        await _handler.HandleAsync(new DeleteJobCommand(job.Id), CancellationToken.None);

        await _realtime.Received(1).VersionChangedAsync(RealtimeDocumentKind.Invoice, invoice.Id, null, Arg.Any<CancellationToken>());
        Assert.Single(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_saved_delete_of_a_Job_without_documents_sends_nothing()
    {
        Given(Nov26Visit);

        await _handler.HandleAsync(new DeleteJobCommand(_job.Id), CancellationToken.None);

        Assert.Empty(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_refused_delete_or_a_lost_save_sends_nothing()
    {
        var (job, _) = JobWithDocuments.WithDraftEstimate(UtcNow.AddDays(-1));
        Found(job);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(false);

        await _handler.HandleAsync(new DeleteJobCommand(job.Id), CancellationToken.None);
        job.Cancel(new DateOnly(2026, 11, 24));
        await _handler.HandleAsync(new DeleteJobCommand(job.Id), CancellationToken.None);

        Assert.Empty(_realtime.ReceivedCalls());
    }

    private void Found(Job job)
    {
        _job = job;
        _repository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(call => call.Arg<Guid>() == job.Id ? job : null);
    }
}