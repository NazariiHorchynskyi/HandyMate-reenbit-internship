namespace ServiceProvider.Application.Notifications.ReadNotifications;

/// <summary>
/// Opens the Notifications screen of the signed-in Provider (Story 6.7, Design Note 6.7-T1, decision C1): returns the unread
/// cards and marks exactly those read. No parameters: the list is never paged or capped.
/// </summary>
public sealed record ReadNotificationsCommand;