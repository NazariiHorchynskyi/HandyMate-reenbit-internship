using ServiceProvider.Domain.Invoices;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Domain.Tests.Invoices;

/// <summary>
/// The Customer's payment (Story 5.9, Design Note 5.9-T1): <see cref="Invoice.Pay"/> works on a Pending Invoice only, sets Paid, the
/// day in the Provider's time zone and the moment, raises the version by 1 and returns the <c>InvoicePaid</c> event; a Paid, Rejected
/// or Canceled Invoice refuses and changes nothing; <see cref="Invoice.Cancel"/> still leaves a Paid one.
/// </summary>
public sealed partial class InvoiceTests
{
    [Fact]
    public void Pay_makes_a_Pending_Invoice_Paid_with_the_Providers_day_and_the_moment_raises_the_version_and_returns_the_event()
    {
        var invoice = LinkedInvoice(InvoiceStatus.Pending);
        var link = (invoice.LinkToken, invoice.LinkExpiresAt);

        // 07:30 UTC on Dec 6 is 11:30 PM on Dec 5 in Los Angeles; in Tokyo it is already Dec 6.
        var paidEvent = invoice.Pay(LateEveningInLosAngeles, LosAngeles, TestDocumentDetails.Any);

        Assert.Equal((InvoiceStatus.Paid, new DateOnly(2026, 12, 5), (DateTimeOffset?)LateEveningInLosAngeles, 1), (invoice.Status, invoice.PaidOn, invoice.PaidAt, invoice.Version));
        Assert.Equal(link, (invoice.LinkToken, invoice.LinkExpiresAt));
        Assert.Equal(
            (InvoiceEventType.InvoicePaid, invoice.Id, invoice.ProviderId, LateEveningInLosAngeles, new DateOnly(2026, 12, 5)),
            (paidEvent.Type, paidEvent.InvoiceId, paidEvent.ProviderId, paidEvent.OccurredAt, paidEvent.On));
        Assert.Equal(7, paidEvent.Id.Version);
        Assert.Null(invoice.RejectedOn);
        Assert.Equal(PaymentMethod.Online, invoice.PaymentMethod);
        Assert.Null(paidEvent.Comment);
    }

    [Fact]
    public void Pay_gives_the_day_of_a_time_zone_where_it_is_already_tomorrow()
    {
        var invoice = NewPendingInvoice();

        var paidEvent = invoice.Pay(LateEveningInLosAngeles, "Asia/Tokyo", TestDocumentDetails.Any);

        Assert.Equal((new DateOnly(2026, 12, 6), new DateOnly(2026, 12, 6)), (invoice.PaidOn, paidEvent.On));
    }

    [Theory]
    [InlineData(InvoiceStatus.Paid, InvoiceRule.AlreadyAnswered)]
    [InlineData(InvoiceStatus.Rejected, InvoiceRule.AlreadyAnswered)]
    [InlineData(InvoiceStatus.Canceled, InvoiceRule.NotPending)]
    public void Pay_refuses_an_Invoice_that_is_not_Pending_and_changes_nothing(InvoiceStatus status, InvoiceRule rule)
    {
        var invoice = LinkedInvoice(status);

        var exception = Assert.Throws<InvoiceRuleException>(() => invoice.Pay(LateEveningInLosAngeles, LosAngeles, TestDocumentDetails.Any));

        Assert.Equal(rule, exception.Rule);
        Assert.Equal((status, (DateOnly?)null, (DateTimeOffset?)null, (PaymentMethod?)null, 0), (invoice.Status, invoice.PaidOn, invoice.PaidAt, invoice.PaymentMethod, invoice.Version));
    }

    [Fact]
    public void A_Paid_Invoice_cannot_be_paid_twice_and_Cancel_still_leaves_it_Paid()
    {
        var invoice = LinkedInvoice(InvoiceStatus.Pending);
        invoice.Pay(LateEveningInLosAngeles, LosAngeles, TestDocumentDetails.Any);

        Assert.Throws<InvoiceRuleException>(() => invoice.Pay(LateEveningInLosAngeles.AddHours(1), LosAngeles, TestDocumentDetails.Any));
        invoice.Cancel(TestDocumentDetails.Any);

        Assert.Equal((InvoiceStatus.Paid, 1, new DateOnly(2026, 12, 5)), (invoice.Status, invoice.Version, invoice.PaidOn));
    }
}