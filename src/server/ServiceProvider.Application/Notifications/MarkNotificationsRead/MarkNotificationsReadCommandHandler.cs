namespace ServiceProvider.Application.Notifications.MarkNotificationsRead;

/// <summary>
/// Marks exactly the notifications sent read (BUG-057), so an answer that arrived after the list stays new. Repeating it is safe: a
/// notification that is already read keeps its time.
/// </summary>
public sealed class MarkNotificationsReadCommandHandler(INotificationRepository repository, TimeProvider timeProvider)
{
    public async Task HandleAsync(MarkNotificationsReadCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        if (command.Ids.Count == 0)
        {
            return;
        }

        await repository.MarkReadAsync(command.Ids, timeProvider.GetUtcNow(), cancellationToken);
    }
}