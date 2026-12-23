using ServiceProvider.Application.Notifications;
using ServiceProvider.Domain;
using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Notifications;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Application.Tests.Notifications;

/// <summary>
/// <see cref="NotificationMapper"/> (Story 6.7, Design Note 6.7-T1, section 2, step 2): one notification per event, the four
/// types, the values copied from the document and the current details, the comment of a rejection only, and the list of the known
/// types a later event type has to join (risk 8).
/// </summary>
public sealed class NotificationMapperTests
{
    private const string LosAngeles = "America/Los_Angeles";
    private const string JobTitle = "Fix kitchen sink";

    private static readonly DocumentDetails CurrentDetails = new(JobTitle, null, "Renamed Customer", null);

    private static readonly DateTimeOffset Now = new(2026, 12, 6, 7, 30, 0, TimeSpan.Zero);

    /// <summary>
    /// The types the four Customer events map to. A new <see cref="NotificationType"/> (an Epic 8 payment) fails this test
    /// until its author decides which event writes it and which tab it belongs to (risk 8).
    /// </summary>
    [Fact]
    public void The_known_notification_types_are_the_four_Customer_answers()
    {
        Assert.Equal(
            ["EstimateApproved", "EstimateRejected", "InvoiceRejected", "InvoicePaid"],
            Enum.GetNames<NotificationType>());
    }

    [Fact]
    public void Every_known_type_belongs_to_exactly_one_tab()
    {
        var estimates = NotificationTabs.TypesOf(ProviderTab.Estimates);
        var invoices = NotificationTabs.TypesOf(ProviderTab.Invoices);

        Assert.Equal(Enum.GetValues<NotificationType>().Order().ToList(), estimates.Concat(invoices).Order().ToList());
        Assert.Empty(estimates.Intersect(invoices));
    }

    [Fact]
    public void An_approval_copies_the_number_the_Customer_name_the_Job_title_and_the_total_with_no_comment()
    {
        var (estimate, _) = NewEstimate();
        estimate.Approve(Now, LosAngeles, TestDocumentDetails.Any);

        var notification = NotificationMapper.ForEstimate(estimate, EstimateEventType.EstimateApproved, CurrentDetails, Now);

        Assert.Equal(NotificationType.EstimateApproved, notification.Type);
        Assert.Equal(estimate.ProviderId, notification.ProviderId);
        Assert.Equal(estimate.Id, notification.DocumentId);
        Assert.Equal("E-0001", notification.DocumentNumber);
        Assert.Equal("Renamed Customer", notification.CustomerName);
        Assert.Equal(JobTitle, notification.JobTitle);
        Assert.Equal(estimate.Total, notification.Total);
        Assert.Null(notification.Comment);
        Assert.Equal(Now, notification.OccurredAt);
        Assert.Null(notification.ReadAt);

        // A version-7 id made from the moment of the answer, so the list can break a tie on OccurredAt by the id.
        Assert.Equal(Now, GuidV7.TimeOf(notification.Id));
    }

    [Fact]
    public void A_rejected_Estimate_is_EstimateRejected_with_the_comment()
    {
        var (estimate, _) = NewEstimate();
        estimate.Reject("Can you do $150?", Now, LosAngeles);

        var notification = NotificationMapper.ForEstimate(estimate, EstimateEventType.EstimateNotApproved, CurrentDetails, Now);

        Assert.Equal(NotificationType.EstimateRejected, notification.Type);
        Assert.Equal("Can you do $150?", notification.Comment);
        Assert.Equal("Renamed Customer", notification.CustomerName);
    }

    [Fact]
    public void A_paid_Invoice_is_InvoicePaid_with_the_stored_total_and_no_comment()
    {
        var invoice = NewInvoice();
        invoice.Pay(Now, LosAngeles, TestDocumentDetails.Any);

        var notification = NotificationMapper.ForInvoice(invoice, InvoiceEventType.InvoicePaid, CurrentDetails, Now);

        Assert.Equal(NotificationType.InvoicePaid, notification.Type);
        Assert.Equal("I-0001", notification.DocumentNumber);
        Assert.Equal(invoice.Total, notification.Total);
        Assert.Equal(invoice.Id, notification.DocumentId);
        Assert.Null(notification.Comment);
    }

    [Fact]
    public void A_rejected_Invoice_is_InvoiceRejected_with_the_comment()
    {
        var invoice = NewInvoice();
        invoice.Reject("Too high", Now, LosAngeles);

        var notification = NotificationMapper.ForInvoice(invoice, InvoiceEventType.InvoiceRejected, CurrentDetails, Now);

        Assert.Equal(NotificationType.InvoiceRejected, notification.Type);
        Assert.Equal("Too high", notification.Comment);
    }

    [Fact]
    public void An_unknown_event_type_is_refused()
    {
        var (estimate, _) = NewEstimate();
        var invoice = NewInvoice();

        Assert.Throws<ArgumentOutOfRangeException>(() => NotificationMapper.ForEstimate(estimate, (EstimateEventType)42, CurrentDetails, Now));
        Assert.Throws<ArgumentOutOfRangeException>(() => NotificationMapper.ForInvoice(invoice, (InvoiceEventType)42, CurrentDetails, Now));
    }

    private static (Estimate Estimate, Job Job) NewEstimate()
    {
        var created = Now.AddDays(-8);
        var provider = Provider.Create(Guid.NewGuid(), created, LosAngeles);
        var customer = Customer.Create(provider.Id, created, "Test Customer", "customer@example.com", ["5552345678"], [], null, null, null);
        var job = Job.Create(
            provider.Id,
            customer.Id,
            created,
            LosAngeles,
            "12 Main St",
            JobTitle,
            [new VisitInput(new DateOnly(2026, 12, 20), new TimeOnly(9, 0), new TimeOnly(10, 0), "Fix the leak")]);
        var estimate = Estimate.Create(provider, job, customer, created, [new EstimateLineItemInput("Valve", 45m, CatalogItemType.Material, TaxStatus.NotTaxable, 2)]);
        estimate.GenerateLink(created);
        return (estimate, job);
    }

    private static Invoice NewInvoice()
    {
        var created = Now.AddDays(-8);
        var provider = Provider.Create(Guid.NewGuid(), created, LosAngeles);
        var customer = Customer.Create(provider.Id, created, "Test Customer", "customer@example.com", ["5552345678"], [], null, null, null);
        var job = Job.Create(
            provider.Id,
            customer.Id,
            created,
            LosAngeles,
            "12 Main St",
            JobTitle,
            [new VisitInput(new DateOnly(2026, 12, 20), new TimeOnly(9, 0), new TimeOnly(10, 0), "Fix the leak")]);
        var invoice = Invoice.Create(provider, job, customer, created, [new EstimateLineItemInput("Valve", 45m, CatalogItemType.Material, TaxStatus.NotTaxable, 2)]);
        invoice.GenerateLink(created);
        return invoice;
    }
}