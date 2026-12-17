using System.Text;
using System.Text.Json.Serialization;

using ServiceProvider.Application.Notifications.ReadNotifications;
using ServiceProvider.Domain.Notifications;

namespace ServiceProvider.Api.Dto;

// The summaries stay on one line on purpose: a line break reaches openapi.json as \r\n on Windows and \n on Linux.
/// <summary>The cards the Notifications screen shows (Story 6.7), in an object so later fields do not break the contract. The same rows are read from this moment on.</summary>
/// <param name="Notifications">The unread notifications, newest first; empty when there are none.</param>
public sealed record NotificationsResponse(IReadOnlyList<NotificationResponse> Notifications)
{
    public static NotificationsResponse From(IReadOnlyList<NotificationItem> items)
    {
        ArgumentNullException.ThrowIfNull(items);

        return new NotificationsResponse([.. items.Select(NotificationResponse.From)]);
    }

    // ToString() shows the count only: the cards carry personal data, and an accidental log must not carry it.
    private bool PrintMembers(StringBuilder builder)
    {
        builder.Append("Notifications = ").Append(Notifications.Count);
        return true;
    }
}

/// <summary>One notification card (Story 6.7), with the values copied when the Customer answered: a renamed Job or a deleted document never changes it.</summary>
/// <param name="Id">The notification id.</param>
/// <param name="Type">What happened.</param>
/// <param name="DocumentId">The Estimate's or the Invoice's id, kept for later; the card is not tappable.</param>
/// <param name="DocumentNumber">The document's number as it was then, e.g. <c>E-0001</c>.</param>
/// <param name="CustomerName">The Customer's name as the document copied it.</param>
/// <param name="JobTitle">The Job's title as it read then.</param>
/// <param name="Total">The document's stored total, with tax: the same amount as the email.</param>
/// <param name="Comment">The Customer's comment of a rejection, whole; null for an approval or a payment.</param>
/// <param name="OccurredAt">When the Customer answered, with a zero offset.</param>
public sealed record NotificationResponse(
    Guid Id,
    [property: JsonConverter(typeof(JsonStringEnumConverter<NotificationType>))] NotificationType Type,
    Guid DocumentId,
    string DocumentNumber,
    string CustomerName,
    string JobTitle,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal Total,
    string? Comment,
    DateTimeOffset OccurredAt)
{
    public static NotificationResponse From(NotificationItem item)
    {
        ArgumentNullException.ThrowIfNull(item);

        return new NotificationResponse(
            item.Id,
            item.Type,
            item.DocumentId,
            item.DocumentNumber,
            item.CustomerName,
            item.JobTitle,
            item.Total,
            item.Comment,
            item.OccurredAt);
    }

    // ToString() shows the id and the type only: the rest is personal data, and an accidental log must not carry it.
    private bool PrintMembers(StringBuilder builder)
    {
        builder.Append("Id = ").Append(Id).Append(", Type = ").Append(Type);
        return true;
    }
}

/// <summary>Whether the bell shows a dot (Story 6.7), in an object so later fields do not break the contract.</summary>
/// <param name="HasNew">True while the Provider has a notification they have not read.</param>
public sealed record HasNewNotificationsResponse(bool HasNew);