using Microsoft.AspNetCore.SignalR;

using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Notifications;

namespace ServiceProvider.Api.Realtime;

/// <summary>
/// Sends the hints of <see cref="IRealtimePublisher"/> through the two hubs (Story 6.7, live updates T1, section 2). Never throws: a
/// failed send is logged with ids only and swallowed, so the action's answer does not change.
/// </summary>
internal sealed partial class HubRealtimePublisher(
    IHubContext<ProviderHub> providerHub,
    IHubContext<CustomerHub> customerHub,
    ILogger<HubRealtimePublisher> logger) : IRealtimePublisher
{
    // A client that stopped reading can hold a send while its buffer is full: after this wait the action answers and the send goes
    // on in the background (logged as not sent).
    private static readonly TimeSpan SendTimeout = TimeSpan.FromSeconds(2);

    // The save is done when a hint is sent: a request cancelled now still sends it, so the hubs are not given the request's token.
    public async Task NotificationCreatedAsync(Notification notification, Guid jobId, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(notification);
        try
        {
            await providerHub.Clients
                .Group(RealtimeContract.ProviderGroup(notification.ProviderId))
                .SendAsync(RealtimeContract.NotificationCreatedEvent, NotificationCreatedMessage.From(notification, jobId), CancellationToken.None)
                .WaitAsync(SendTimeout, CancellationToken.None);
        }
#pragma warning disable CA1031 // A hint is best effort: whatever the hub throws, the saved action keeps its answer (risk 3).
        catch (Exception exception)
#pragma warning restore CA1031
        {
            LogNotificationFailed(exception, notification.Id, notification.ProviderId);
        }
    }

    // Live updates T3, step 2: a stub until the build.
    public Task DocumentChangedAsync(RealtimeDocumentChange change, CancellationToken cancellationToken) => Task.CompletedTask;

    public async Task VersionChangedAsync(RealtimeDocumentKind kind, Guid documentId, int? version, CancellationToken cancellationToken)
    {
        try
        {
            await customerHub.Clients
                .Group(RealtimeContract.DocumentGroup(kind, documentId))
                .SendAsync(RealtimeContract.VersionChangedEvent, new VersionChangedMessage(version), CancellationToken.None)
                .WaitAsync(SendTimeout, CancellationToken.None);
        }
#pragma warning disable CA1031 // A hint is best effort: whatever the hub throws, the saved action keeps its answer (risk 3).
        catch (Exception exception)
#pragma warning restore CA1031
        {
            LogVersionFailed(exception, kind, documentId);
        }
    }

    // Ids only: never the link token, the Customer's name or the values on the card.
    [LoggerMessage(Level = LogLevel.Error, Message = "Live update NotificationCreated {NotificationId} for Provider {ProviderId} was not sent.")]
    private partial void LogNotificationFailed(Exception exception, Guid notificationId, Guid providerId);

    [LoggerMessage(Level = LogLevel.Error, Message = "Live update VersionChanged for {Kind} {DocumentId} was not sent.")]
    private partial void LogVersionFailed(Exception exception, RealtimeDocumentKind kind, Guid documentId);
}