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
    public bool RaisesVersion => Change is not (DocumentChange.Created or DocumentChange.LinkGenerated);

    /// <summary>
    /// The change of a saved Estimate, with its saved version; <see cref="DocumentChange.Deleted"/> gives <see cref="Deleted"/>'s change
    /// (no version) instead of throwing, as handlers call it after the save, where a throw would fail an action already saved.
    /// </summary>
    public static RealtimeDocumentChange Of(Estimate estimate, DocumentChange change)
    {
        ArgumentNullException.ThrowIfNull(estimate);
        return Of(RealtimeDocumentKind.Estimate, estimate.Id, estimate.JobId, estimate.ProviderId, change, estimate.Version);
    }

    /// <summary>The change of a saved Invoice, with its saved version; <see cref="DocumentChange.Deleted"/> as for an Estimate.</summary>
    public static RealtimeDocumentChange Of(Invoice invoice, DocumentChange change)
    {
        ArgumentNullException.ThrowIfNull(invoice);
        return Of(RealtimeDocumentKind.Invoice, invoice.Id, invoice.JobId, invoice.ProviderId, change, invoice.Version);
    }

    /// <summary>A deleted document: no version. The ids are taken before the delete.</summary>
    public static RealtimeDocumentChange Deleted(RealtimeDocumentKind kind, Guid documentId, Guid jobId, Guid providerId) =>
        new(kind, documentId, jobId, providerId, DocumentChange.Deleted, null);

    private static RealtimeDocumentChange Of(
        RealtimeDocumentKind kind,
        Guid documentId,
        Guid jobId,
        Guid providerId,
        DocumentChange change,
        int version) =>
        change == DocumentChange.Deleted
            ? Deleted(kind, documentId, jobId, providerId)
            : new RealtimeDocumentChange(kind, documentId, jobId, providerId, change, version);
}