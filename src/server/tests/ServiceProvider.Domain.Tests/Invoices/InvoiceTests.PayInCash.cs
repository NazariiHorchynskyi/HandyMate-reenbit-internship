using ServiceProvider.Domain.Invoices;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Domain.Tests.Invoices;

/// <summary>
/// The Provider's Paid in cash (Story 5.9, Design Note 5.9-T1, decision 20): <see cref="Invoice.PayInCash"/> is the same Paid step as
/// <see cref="Invoice.Pay"/> started by the Provider: a Pending Invoice only, Paid, the day in the Provider's time zone, the payment
/// method Cash, <c>PaidAt</c> = the time of the payment, no event, the version raised by 1; any other status refuses with <c>NotPending</c> and changes nothing.
/// </summary>
public sealed partial class InvoiceTests
{
    [Fact]
    public void PayInCash_makes_a_Pending_Invoice_Paid_in_Cash_with_the_Providers_day_and_the_moment_and_raises_the_version()
    {
        var invoice = LinkedInvoice(InvoiceStatus.Pending);
        var link = (invoice.LinkToken, invoice.LinkExpiresAt);

        // 07:30 UTC on Dec 6 is 11:30 PM on Dec 5 in Los Angeles.
        invoice.PayInCash(LateEveningInLosAngeles, LosAngeles, TestDocumentDetails.Any);

        Assert.Equal(
            (InvoiceStatus.Paid, new DateOnly(2026, 12, 5), (DateTimeOffset?)LateEveningInLosAngeles, (PaymentMethod?)PaymentMethod.Cash, 1),
            (invoice.Status, invoice.PaidOn, invoice.PaidAt, invoice.PaymentMethod, invoice.Version));
        Assert.Equal(link, (invoice.LinkToken, invoice.LinkExpiresAt));
        Assert.Null(invoice.RejectedOn);
    }

    [Fact]
    public void PayInCash_works_on_a_Pending_Invoice_with_no_link_and_gives_the_day_of_a_time_zone_where_it_is_already_tomorrow()
    {
        var invoice = NewPendingInvoice();
        Assert.Null(invoice.LinkToken);

        invoice.PayInCash(LateEveningInLosAngeles, "Asia/Tokyo", TestDocumentDetails.Any);

        Assert.Equal((InvoiceStatus.Paid, new DateOnly(2026, 12, 6)), (invoice.Status, invoice.PaidOn));
    }

    [Theory]
    [InlineData(InvoiceStatus.Paid)]
    [InlineData(InvoiceStatus.Rejected)]
    [InlineData(InvoiceStatus.Canceled)]
    public void PayInCash_refuses_an_Invoice_that_is_not_Pending_with_NotPending_and_changes_nothing(InvoiceStatus status)
    {
        var invoice = LinkedInvoice(status);

        var exception = Assert.Throws<InvoiceRuleException>(() => invoice.PayInCash(LateEveningInLosAngeles, LosAngeles, TestDocumentDetails.Any));

        Assert.Equal(InvoiceRule.NotPending, exception.Rule);
        Assert.Equal((status, (DateOnly?)null, (DateTimeOffset?)null, (PaymentMethod?)null, 0), (invoice.Status, invoice.PaidOn, invoice.PaidAt, invoice.PaymentMethod, invoice.Version));
    }

    [Fact]
    public void A_Paid_in_cash_Invoice_cannot_be_paid_again_either_way_and_Cancel_still_leaves_it_Paid()
    {
        var invoice = LinkedInvoice(InvoiceStatus.Pending);
        invoice.PayInCash(LateEveningInLosAngeles, LosAngeles, TestDocumentDetails.Any);

        Assert.Throws<InvoiceRuleException>(() => invoice.PayInCash(LateEveningInLosAngeles.AddHours(1), LosAngeles, TestDocumentDetails.Any));
        Assert.Throws<InvoiceRuleException>(() => invoice.Pay(LateEveningInLosAngeles.AddHours(1), LosAngeles, TestDocumentDetails.Any));
        invoice.Cancel(TestDocumentDetails.Any);

        Assert.Equal((InvoiceStatus.Paid, 1, PaymentMethod.Cash, new DateOnly(2026, 12, 5)), (invoice.Status, invoice.Version, invoice.PaymentMethod, invoice.PaidOn));
    }
}