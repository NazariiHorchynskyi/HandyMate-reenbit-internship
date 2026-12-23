using NSubstitute;

using ServiceProvider.Domain.Notifications;

namespace ServiceProvider.Application.Tests.Invoices.PublicInvoices.RejectInvoice;

/// <summary>
/// The notification a rejection writes (Story 6.7, Design Note 6.7-T1, section 2): one
/// <see cref="NotificationType.InvoiceRejected"/> with the comment, and none at all when nothing is saved.
/// </summary>
public sealed partial class RejectInvoiceCommandHandlerTests
{
    [Fact]
    public async Task A_rejection_adds_one_InvoiceRejected_notification_with_the_copied_values_and_the_comment()
    {
        var added = RecordNotifications();
        var (invoice, _) = StoredUntil(Now.AddDays(1));

        await HandleAsync(invoice.Version, "Too high");

        var notification = Assert.Single(added);
        Assert.Equal(NotificationType.InvoiceRejected, notification.Type);
        Assert.Equal(invoice.ProviderId, notification.ProviderId);
        Assert.Equal(invoice.Id, notification.DocumentId);
        Assert.Equal(invoice.Number, notification.DocumentNumber);
        Assert.Equal("Renamed Customer", notification.CustomerName);
        Assert.Equal(JobTitle, notification.JobTitle);
        Assert.Equal(invoice.Total, notification.Total);
        Assert.Equal(Now, notification.OccurredAt);
        Assert.Equal("Too high", notification.Comment);
        Assert.Null(notification.ReadAt);
    }

    [Fact]
    public async Task A_rejection_with_no_comment_adds_no_notification()
    {
        var added = RecordNotifications();
        var (invoice, _) = StoredUntil(Now.AddDays(1));

        await HandleAsync(invoice.Version, comment: null);

        Assert.Empty(added);
    }

    private List<Notification> RecordNotifications()
    {
        var added = new List<Notification>();
        _repository.When(repository => repository.AddNotification(Arg.Any<Notification>()))
            .Do(call => added.Add(call.Arg<Notification>()));
        return added;
    }
}