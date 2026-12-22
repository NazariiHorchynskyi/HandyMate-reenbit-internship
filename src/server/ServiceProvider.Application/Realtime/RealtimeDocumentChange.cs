using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Application.Realtime;

/// <summary>
/// One saved change of one document (Story 6.7, live updates T3, decision 1): what a handler passes to
/// <see cref="IRealtimePublisher.DocumentChangedAsync"/> once per document it changed, after the save. The Provider is the saved
/// document's own, never the signed-in one, so a public handler sends to the right group.
/// </summary>
/// <param name="Kind">The kind of the document.</param>
/// <param name="DocumentId">The document's id.</param>
/// <param name="JobId">The document's Job.</param>
/// <param name="ProviderId">The document's Provider: the group the hint goes to.</param>
/// <param name="Change">What happened.</param>
/// <param name="Version">The saved version, as the REST read gives it; null only for <see cref="DocumentChange.Deleted"/>.</param>
public sealed record RealtimeDocumentChange(
    RealtimeDocumentKind Kind,
    Guid DocumentId,
    Guid JobId,
    Guid ProviderId,
    DocumentChange Change,
    int? Version)
{
    /// <summary>
    /// Whether the change raised the version, so the Customer's page hears about it (<c>VersionChanged</c>, as in T1): every change but
    /// <see cref="DocumentChange.Created"/> (no page has the link yet) and <see cref="DocumentChange.LinkGenerated"/> (the version stays).
    /// </summary>
    public bool RaisesVersion => Version is not null || Change == DocumentChange.Deleted; // Live updates T3, step 2: a stub.

    /// <summary>The change of a saved Estimate, with its saved version.</summary>
    /// <exception cref="ArgumentException"><paramref name="change"/> is <see cref="DocumentChange.Deleted"/>: use <see cref="Deleted"/>.</exception>
    public static RealtimeDocumentChange Of(Estimate estimate, DocumentChange change)
    {
        ArgumentNullException.ThrowIfNull(estimate);
        GuardNotDeleted(change);
        return new RealtimeDocumentChange(RealtimeDocumentKind.Estimate, estimate.Id, estimate.JobId, estimate.ProviderId, change, estimate.Version);
    }

    /// <summary>The change of a saved Invoice, with its saved version.</summary>
    /// <exception cref="ArgumentException"><paramref name="change"/> is <see cref="DocumentChange.Deleted"/>: use <see cref="Deleted"/>.</exception>
    public static RealtimeDocumentChange Of(Invoice invoice, DocumentChange change)
    {
        ArgumentNullException.ThrowIfNull(invoice);
        GuardNotDeleted(change);
        return new RealtimeDocumentChange(RealtimeDocumentKind.Invoice, invoice.Id, invoice.JobId, invoice.ProviderId, change, invoice.Version);
    }

    /// <summary>A deleted document: no version. The ids are taken before the delete.</summary>
    public static RealtimeDocumentChange Deleted(RealtimeDocumentKind kind, Guid documentId, Guid jobId, Guid providerId) =>
        new(kind, documentId, jobId, providerId, DocumentChange.Deleted, null);

    private static void GuardNotDeleted(DocumentChange change)
    {
        if (change == DocumentChange.Deleted)
        {
            throw new ArgumentException("A deleted document has no version: use Deleted.", nameof(change));
        }
    }
}