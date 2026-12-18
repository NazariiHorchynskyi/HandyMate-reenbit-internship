using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Notifications;

namespace ServiceProvider.Api.Realtime;

/// <summary>
/// Sends the hints of <see cref="IRealtimePublisher"/> through the two hubs (Story 6.7, live updates T1, section 2). Stub of part 1:
/// sends nothing; the implementation sends through the hubs' groups and never throws.
/// </summary>
internal sealed class HubRealtimePublisher : IRealtimePublisher
{
    public Task NotificationCreatedAsync(Notification notification, Guid jobId, CancellationToken cancellationToken) => Task.CompletedTask;

    public Task VersionChangedAsync(RealtimeDocumentKind kind, Guid documentId, int? version, CancellationToken cancellationToken) => Task.CompletedTask;
}
