using NSubstitute;

using ServiceProvider.Application.Jobs;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Application.Tests.TestSupport;

namespace ServiceProvider.Application.Tests.Jobs;

/// <summary>
/// The versions a Job action takes before it changes the Job (Story 6.7, live updates T1 and T3, section 2): after the save, one
/// <c>DocumentChanged</c> with the action's change for each document whose version rose and none for one whose version stayed, such as
/// the Paid Invoice of a Job.
/// </summary>
public sealed class JobDocumentVersionsTests
{
    private static readonly DateTimeOffset Created = new(2026, 11, 20, 15, 0, 0, TimeSpan.Zero);

    private readonly IRealtimePublisher _realtime = Substitute.For<IRealtimePublisher>();

    [Fact]
    public async Task Sends_one_DocumentChanged_for_a_document_whose_version_rose_and_none_for_the_Paid_Invoice_that_kept_its_own()
    {
        var (job, estimate, invoice) = JobWithDocuments.CompletedWithPaidInvoice(Created);
        var before = new JobDocumentVersions(estimate.Version - 1, invoice.Version);

        await before.PublishCanceledAsync(job, _realtime, CancellationToken.None);

        await _realtime.Received(1).DocumentChangedAsync(
            new RealtimeDocumentChange(RealtimeDocumentKind.Estimate, estimate.Id, estimate.JobId, estimate.ProviderId, DocumentChange.Canceled, estimate.Version),
            Arg.Any<CancellationToken>());
        Assert.Single(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task Move_to_Active_sends_MovedToActive_for_a_document_whose_version_rose()
    {
        var (job, estimate, invoice) = JobWithDocuments.CompletedWithPaidInvoice(Created);
        var before = new JobDocumentVersions(estimate.Version - 1, invoice.Version);

        await before.PublishMovedToActiveAsync(job, _realtime, CancellationToken.None);

        await _realtime.Received(1).DocumentChangedAsync(
            new RealtimeDocumentChange(RealtimeDocumentKind.Estimate, estimate.Id, estimate.JobId, estimate.ProviderId, DocumentChange.MovedToActive, estimate.Version),
            Arg.Any<CancellationToken>());
        Assert.Single(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task Sends_nothing_when_no_version_rose()
    {
        var (job, _, _) = JobWithDocuments.CompletedWithPaidInvoice(Created);

        await JobDocumentVersions.Of(job).PublishCanceledAsync(job, _realtime, CancellationToken.None);
        await JobDocumentVersions.Of(job).PublishMovedToActiveAsync(job, _realtime, CancellationToken.None);

        Assert.Empty(_realtime.ReceivedCalls());
    }
}