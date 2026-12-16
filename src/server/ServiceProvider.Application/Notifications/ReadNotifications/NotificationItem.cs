using System.Text;

using ServiceProvider.Domain.Notifications;

namespace ServiceProvider.Application.Notifications.ReadNotifications;

/// <summary>One card of the Notifications screen (Story 6.7, Design Note 6.7-T1), with the values copied when the Customer answered.</summary>
/// <param name="Id">The notification's id.</param>
/// <param name="Type">What happened.</param>
/// <param name="DocumentId">The Estimate's or the Invoice's id, kept for later; the card is not tappable.</param>
/// <param name="DocumentNumber">The document's number as it was then, e.g. <c>E-0001</c>.</param>
/// <param name="CustomerName">The Customer's name as the document copied it.</param>
/// <param name="JobTitle">The Job's title as it read then.</param>
/// <param name="Total">The document's stored total, with tax.</param>
/// <param name="Comment">The Customer's comment of a rejection, whole; null for an approval or a payment.</param>
/// <param name="OccurredAt">When the Customer answered.</param>
public sealed record NotificationItem(
    Guid Id,
    NotificationType Type,
    Guid DocumentId,
    string DocumentNumber,
    string CustomerName,
    string JobTitle,
    decimal Total,
    string? Comment,
    DateTimeOffset OccurredAt)
{
    // ToString() shows the id and the type only: the name, the title and the comment are personal data, and an accidental log
    // must not carry them.
    private bool PrintMembers(StringBuilder builder)
    {
        builder.Append("Id = ").Append(Id).Append(", Type = ").Append(Type);
        return true;
    }
}