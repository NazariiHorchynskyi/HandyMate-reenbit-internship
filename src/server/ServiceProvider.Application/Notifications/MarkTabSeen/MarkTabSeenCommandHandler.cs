#pragma warning disable CS9113 // Parameter is unread: a stub until the build task (Story 6.7, Design Note 6.7-T1).
using ServiceProvider.Application.Providers;

namespace ServiceProvider.Application.Notifications.MarkTabSeen;

/// <summary>
/// Saves "opened now" for one tab of the signed-in Provider (Story 6.7, Design Note 6.7-T1, step 7): only that tab's dot
/// clears, and a later answer of that tab's types brings it back. No notification is touched.
/// </summary>
public sealed class MarkTabSeenCommandHandler(
    INotificationRepository repository,
    ICurrentProvider currentProvider,
    TimeProvider timeProvider)
{
    public Task HandleAsync(MarkTabSeenCommand command, CancellationToken cancellationToken)
    {
        throw new NotImplementedException();
    }
}