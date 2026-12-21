using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Notifications;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Api.Realtime;

/// <summary>
/// The names shared with the client's <c>realtime-contract.ts</c> (Story 6.7, live updates T1, decision D1; T3): the hub paths, the event
/// and method names and the groups. A change here is a change to the client too; the tests pin each message's JSON.
/// </summary>
public static class RealtimeContract
{
    /// <summary>The Provider's hub: signed in, joined to its own group.</summary>
    public const string ProviderHubPath = "/hubs/provider";

    /// <summary>The Customer's hub: anonymous, a page watches one document after <see cref="WatchMethod"/>.</summary>
    public const string CustomerHubPath = "/hubs/customer";

    /// <summary>The event sent to a Provider when a Customer answered.</summary>
    public const string NotificationCreatedEvent = "NotificationCreated";

    /// <summary>The event sent to a Provider when one of its Estimates or Invoices changed (live updates T3).</summary>
    public const string DocumentChangedEvent = "DocumentChanged";

    /// <summary>The event sent to the pages watching a document when its version changed.</summary>
    public const string VersionChangedEvent = "VersionChanged";

    /// <summary>The Customer hub's one method: <c>Watch(kind, token)</c>.</summary>
    public const string WatchMethod = "Watch";

    /// <summary>The <c>kind</c> of <c>Watch</c> for an Estimate's link.</summary>
    public const string EstimateKind = "estimate";

    /// <summary>The <c>kind</c> of <c>Watch</c> for an Invoice's link.</summary>
    public const string InvoiceKind = "invoice";

    /// <summary>The group of one Provider's connections: <c>provider:{providerId}</c>.</summary>
    public static string ProviderGroup(Guid providerId) => $"provider:{providerId:D}";

    /// <summary>The group of the pages watching one document: <c>doc:{kind}:{documentId}</c>.</summary>
    public static string DocumentGroup(RealtimeDocumentKind kind, Guid documentId) => $"doc:{KindName(kind)}:{documentId:D}";

    /// <summary>The <c>kind</c> name of a document: <see cref="EstimateKind"/> or <see cref="InvoiceKind"/>.</summary>
    public static string KindName(RealtimeDocumentKind kind) => kind switch
    {
        RealtimeDocumentKind.Estimate => EstimateKind,
        RealtimeDocumentKind.Invoice => InvoiceKind,
        _ => throw new ArgumentOutOfRangeException(nameof(kind), kind, "Unknown document kind."),
    };

    /// <summary>The document kind of a <c>kind</c> name, ordinal; null for anything else.</summary>
    public static RealtimeDocumentKind? ParseKind(string? kind) => kind switch
    {
        EstimateKind => RealtimeDocumentKind.Estimate,
        InvoiceKind => RealtimeDocumentKind.Invoice,
        _ => null,
    };

    /// <summary>The tab whose dot a notification lights: <c>estimates</c> or <c>invoices</c>, from <see cref="NotificationTabs"/>.</summary>
    public static string TabOf(NotificationType type) =>
        NotificationTabs.TypesOf(ProviderTab.Estimates).Contains(type) ? "estimates"
        : NotificationTabs.TypesOf(ProviderTab.Invoices).Contains(type) ? "invoices"
        : throw new ArgumentOutOfRangeException(nameof(type), type, "The notification type belongs to no tab.");
}

/// <summary>A Customer answered: the ids of the new notification, its document and Job, never the values on the card.</summary>
/// <param name="NotificationId">The saved notification.</param>
/// <param name="Type">The <see cref="NotificationType"/> name.</param>
/// <param name="Tab">The tab whose dot it lights: <c>estimates</c> or <c>invoices</c>.</param>
/// <param name="DocumentId">The answered Estimate or Invoice.</param>
/// <param name="JobId">The Job of the document.</param>
/// <param name="OccurredAt">When the Customer answered.</param>
public sealed record NotificationCreatedMessage(Guid NotificationId, string Type, string Tab, Guid DocumentId, Guid JobId, DateTimeOffset OccurredAt)
{
    /// <summary>The message of a saved notification.</summary>
    public static NotificationCreatedMessage From(Notification notification, Guid jobId)
    {
        ArgumentNullException.ThrowIfNull(notification);
        return new NotificationCreatedMessage(
            notification.Id,
            notification.Type.ToString(),
            RealtimeContract.TabOf(notification.Type),
            notification.DocumentId,
            jobId,
            notification.OccurredAt);
    }
}

/// <summary>
/// One of the Provider's documents changed (live updates T3): its kind, ids, what happened and the saved version, never the values
/// on it; the screen reads the rest through REST.
/// </summary>
/// <param name="Kind"><c>estimate</c> or <c>invoice</c>.</param>
/// <param name="DocumentId">The changed Estimate or Invoice.</param>
/// <param name="JobId">The document's Job.</param>
/// <param name="Change">The <see cref="DocumentChange"/> name.</param>
/// <param name="Version">The saved version, as the REST read gives it; null after a delete.</param>
public sealed record DocumentChangedMessage(string Kind, Guid DocumentId, Guid JobId, string Change, int? Version)
{
    /// <summary>The message of a saved change.</summary>
    public static DocumentChangedMessage From(RealtimeDocumentChange change)
    {
        ArgumentNullException.ThrowIfNull(change);
        return new DocumentChangedMessage(
            RealtimeContract.KindName(change.Kind),
            change.DocumentId,
            change.JobId,
            change.Change.ToString(),
            change.Version);
    }
}

/// <summary>A watched document changed: its saved version, or null after a delete.</summary>
/// <param name="Version">The saved version; null when the document was deleted.</param>
public sealed record VersionChangedMessage(int? Version);

/// <summary>The answer of <c>Watch</c>: true when the page now watches the document, false (then closed) otherwise.</summary>
/// <param name="Watching">Whether the connection joined the document's group.</param>
public sealed record WatchResult(bool Watching);