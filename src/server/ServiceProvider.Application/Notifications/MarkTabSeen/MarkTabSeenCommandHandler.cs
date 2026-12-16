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
    public async Task HandleAsync(MarkTabSeenCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // Every endpoint requires a token with a valid provider_id, so a missing one is a bug, not an expected outcome.
        var providerId = currentProvider.ProviderId
            ?? throw new InvalidOperationException("A tab can be marked seen only by a signed-in Provider.");

        await repository.MarkTabSeenAsync(providerId, command.Tab, timeProvider.GetUtcNow(), cancellationToken);
    }
}