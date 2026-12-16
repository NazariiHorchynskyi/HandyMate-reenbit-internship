using ServiceProvider.Api.Dto;
using ServiceProvider.Application.Notifications.ReadNotifications;
using ServiceProvider.Domain.Notifications;

namespace ServiceProvider.Api.Tests.Dto;

public sealed class NotificationsResponseTests
{
    private static readonly DateTimeOffset Moment = new(2026, 12, 15, 9, 0, 0, TimeSpan.Zero);

    [Fact]
    public void A_card_ToString_shows_the_id_and_the_type_only()
    {
        var id = Guid.NewGuid();
        var card = NotificationResponse.From(Item(id));

        Assert.Equal($"NotificationResponse {{ Id = {id}, Type = InvoiceRejected }}", card.ToString());
    }

    [Fact]
    public void The_list_ToString_shows_the_count_and_no_personal_data()
    {
        var list = NotificationsResponse.From([Item(Guid.NewGuid()), Item(Guid.NewGuid())]);

        var text = list.ToString();
        Assert.Equal("NotificationsResponse { Notifications = 2 }", text);
        Assert.DoesNotContain("Zorvan", text, StringComparison.Ordinal);
        Assert.DoesNotContain("Fix kitchen sink", text, StringComparison.Ordinal);
        Assert.DoesNotContain("Too high", text, StringComparison.Ordinal);
    }

    private static NotificationItem Item(Guid id) =>
        new(id, NotificationType.InvoiceRejected, Guid.NewGuid(), "I-0001", "Zorvan Pellicott", "Fix kitchen sink", 90m, "Too high", Moment);
}