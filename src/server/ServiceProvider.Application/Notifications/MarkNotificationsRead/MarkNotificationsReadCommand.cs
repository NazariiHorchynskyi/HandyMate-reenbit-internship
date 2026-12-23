namespace ServiceProvider.Application.Notifications.MarkNotificationsRead;

/// <summary>Marks the notifications the Provider has seen on the screen read (BUG-057).</summary>
/// <param name="Ids">The ids of the cards shown; an unknown, another Provider's, already read or repeated id is skipped.</param>
public sealed record MarkNotificationsReadCommand(IReadOnlyList<Guid> Ids);