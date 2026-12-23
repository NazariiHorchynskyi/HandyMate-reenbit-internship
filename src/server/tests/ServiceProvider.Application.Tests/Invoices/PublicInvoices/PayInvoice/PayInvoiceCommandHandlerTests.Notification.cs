using NSubstitute;

using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Notifications;

namespace ServiceProvider.Application.Tests.Invoices.PublicInvoices.PayInvoice;

/// <summary>
/// The notification a payment writes (Story 6.7, Design Note 6.7-T1, section 2): one <see cref="NotificationType.InvoicePaid"/>
/// with the values copied, and none at all when nothing is saved. The Provider's own Paid in cash goes through another handler
/// and another repository, which has no way to add one.
/// </summary>
public sealed partial class PayInvoiceCommandHandlerTests
{
    [Fact]
    public async Task A_payment_adds_one_InvoicePaid_notification_with_the_copied_values()
    {
        var added = RecordNotifications();
        var (invoice, _) = StoredUntil(Now.AddDays(1));

        await HandleAsync(invoice.Version);

        var notification = Assert.Single(added);
        Assert.Equal(NotificationType.InvoicePaid, notification.Type);
        Assert.Equal(invoice.ProviderId, notification.ProviderId);
        Assert.Equal(invoice.Id, notification.DocumentId);
        Assert.Equal(invoice.Number, notification.DocumentNumber);
        Assert.Equal(CurrentDetails, new DocumentDetails(invoice.JobTitle!, invoice.Address, invoice.CustomerName!, invoice.CustomerPhone));
        Assert.Equal("Renamed Customer", notification.CustomerName);
        Assert.Equal(JobTitle, notification.JobTitle);
        Assert.Equal(invoice.Total, notification.Total);
        Assert.Equal(Now, notification.OccurredAt);
        Assert.Null(notification.Comment);
        Assert.Null(notification.ReadAt);
    }

    [Fact]
    public async Task A_refused_payment_adds_no_notification()
    {
        var added = RecordNotifications();
        var (invoice, _) = StoredUntil(Now.AddDays(-30));

        await HandleAsync(invoice.Version);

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