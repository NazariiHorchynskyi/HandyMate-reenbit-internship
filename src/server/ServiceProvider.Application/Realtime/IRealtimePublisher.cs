using ServiceProvider.Domain.Notifications;

namespace ServiceProvider.Application.Realtime;

/// <summary>
/// Sends a live-update hint to the open pages (Story 6.7, live updates T1, decision A1): called by a handler only after its save
/// returned <c>Saved</c>, once, outside its retry loop. A hint carries ids and the version only; the page reads the rest through REST.
/// The implementation never throws: a failed send is logged and the action's answer does not change.
/// </summary>
public interface IRealtimePublisher
{
    /// <summary>Tells the Provider of <paramref name="notification"/> that a Customer answered.</summary>
    /// <param name="notification">The notification just saved with the answer.</param>
    /// <param name="jobId">The Job of the answered document.</param>
    /// <param name="cancellationToken">The request's token; not used to stop the send: the save is already done, so a canceled request still sends the hint.</param>
    Task NotificationCreatedAsync(Notification notification, Guid jobId, CancellationToken cancellationToken);

    /// <summary>
    /// Tells the Provider of one changed document that it changed (<c>DocumentChanged</c>, live updates T3) and, when
    /// <see cref="RealtimeDocumentChange.RaisesVersion"/>, the Customer pages watching it that its version changed (<c>VersionChanged</c>,
    /// as in T1). One call per changed document.
    /// </summary>
    /// <param name="change">The saved change.</param>
    /// <param name="cancellationToken">The request's token; not used to stop the send: the save is already done, so a canceled request still sends the hint.</param>
    Task DocumentChangedAsync(RealtimeDocumentChange change, CancellationToken cancellationToken);

    /// <summary>Tells the pages watching one document that its version changed.</summary>
    /// <param name="kind">The kind of the document.</param>
    /// <param name="documentId">The document's id.</param>
    /// <param name="version">The saved version; null after a delete.</param>
    /// <param name="cancellationToken">The request's token; not used to stop the send: the save is already done, so a canceled request still sends the hint.</param>
    Task VersionChangedAsync(RealtimeDocumentKind kind, Guid documentId, int? version, CancellationToken cancellationToken);
}