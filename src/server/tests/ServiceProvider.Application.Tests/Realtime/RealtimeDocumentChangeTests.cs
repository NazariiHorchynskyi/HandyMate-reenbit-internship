using ServiceProvider.Application.Realtime;
using ServiceProvider.Application.Tests.TestSupport;

namespace ServiceProvider.Application.Tests.Realtime;

/// <summary>
/// One saved change of one document (Story 6.7, live updates T3, decision 1): the one rule for whether the Customer's page hears about
/// it (<see cref="RealtimeDocumentChange.RaisesVersion"/>), and the factories that take the kind, the ids, the document's own Provider
/// and the saved version from the document.
/// </summary>
public sealed class RealtimeDocumentChangeTests
{
    private static readonly DateTimeOffset Created = new(2026, 11, 20, 15, 0, 0, TimeSpan.Zero);

    [Theory]
    [InlineData(DocumentChange.Created, false)]
    [InlineData(DocumentChange.LinkGenerated, false)]
    [InlineData(DocumentChange.Edited, true)]
    [InlineData(DocumentChange.Approved, true)]
    [InlineData(DocumentChange.Rejected, true)]
    [InlineData(DocumentChange.Paid, true)]
    [InlineData(DocumentChange.PaidInCash, true)]
    [InlineData(DocumentChange.Canceled, true)]
    [InlineData(DocumentChange.MovedToActive, true)]
    [InlineData(DocumentChange.Revised, true)]
    [InlineData(DocumentChange.Deleted, true)]
    public void Every_change_but_Created_and_LinkGenerated_raises_the_version(DocumentChange change, bool raises)
    {
        var documentChange = new RealtimeDocumentChange(RealtimeDocumentKind.Estimate, Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), change, 1);

        Assert.Equal(raises, documentChange.RaisesVersion);
    }

    [Fact]
    public void The_change_of_an_Estimate_and_of_an_Invoice_carries_their_ids_their_own_Provider_and_the_saved_version()
    {
        var (job, estimate, invoice) = JobWithDocuments.WithApprovedEstimateAndInvoice(Created);

        Assert.Equal(
            new RealtimeDocumentChange(RealtimeDocumentKind.Estimate, estimate.Id, job.Id, job.ProviderId, DocumentChange.Approved, estimate.Version),
            RealtimeDocumentChange.Of(estimate, DocumentChange.Approved));
        Assert.Equal(
            new RealtimeDocumentChange(RealtimeDocumentKind.Invoice, invoice.Id, job.Id, job.ProviderId, DocumentChange.Created, 0),
            RealtimeDocumentChange.Of(invoice, DocumentChange.Created));
    }

    [Fact]
    public void A_deleted_document_has_no_version()
    {
        var (job, estimate) = JobWithDocuments.WithDraftEstimate(Created);

        var deleted = RealtimeDocumentChange.Deleted(RealtimeDocumentKind.Estimate, estimate.Id, job.Id, job.ProviderId);

        Assert.Equal((DocumentChange.Deleted, (int?)null), (deleted.Change, deleted.Version));
    }

    [Fact]
    public void Of_with_Deleted_gives_the_deleted_change_with_no_version_and_never_throws_after_a_save()
    {
        var (job, estimate, invoice) = JobWithDocuments.WithApprovedEstimateAndInvoice(Created);

        Assert.Equal(
            RealtimeDocumentChange.Deleted(RealtimeDocumentKind.Estimate, estimate.Id, job.Id, job.ProviderId),
            RealtimeDocumentChange.Of(estimate, DocumentChange.Deleted));
        Assert.Equal(
            RealtimeDocumentChange.Deleted(RealtimeDocumentKind.Invoice, invoice.Id, job.Id, job.ProviderId),
            RealtimeDocumentChange.Of(invoice, DocumentChange.Deleted));
    }
}