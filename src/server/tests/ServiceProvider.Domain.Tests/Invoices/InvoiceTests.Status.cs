using ServiceProvider.Domain.Invoices;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Domain.Tests.Invoices;

/// <summary>
/// The Invoice's side of the Job's status cascade (Story 5.4, Design Note 5.4-T1): <see cref="Invoice.Cancel"/> cancels any
/// Invoice that isn't Paid and stops its link; <see cref="Invoice.Reactivate"/> brings only a Canceled one back to Pending with the
/// link still stopped. Each change raises the Invoice's version by 1; the number and the Line items never change.
/// </summary>
public sealed partial class InvoiceTests
{
    [Fact]
    public void Cancel_cancels_a_Pending_and_a_Rejected_Invoice_stops_the_link_and_raises_the_version_and_leaves_a_Paid_or_Canceled_one()
    {
        var pending = LinkedInvoice(InvoiceStatus.Pending);
        var rejected = LinkedInvoice(InvoiceStatus.Rejected);
        var paid = LinkedInvoice(InvoiceStatus.Paid);
        var canceled = LinkedInvoice(InvoiceStatus.Canceled);
        var paidLink = (paid.LinkToken, paid.LinkExpiresAt);

        foreach (var invoice in new[] { pending, rejected, paid, canceled })
        {
            invoice.Cancel(TestDocumentDetails.Any);
        }

        Assert.Equal(
            [(InvoiceStatus.Canceled, 1, false), (InvoiceStatus.Canceled, 1, false), (InvoiceStatus.Paid, 0, true), (InvoiceStatus.Canceled, 0, true)],
            new[] { pending, rejected, paid, canceled }.Select(invoice => (invoice.Status, invoice.Version, invoice.LinkExpiresAt is not null)));
        Assert.Equal(paidLink, (paid.LinkToken, paid.LinkExpiresAt));
        Assert.All(new[] { pending, rejected }, invoice => Assert.Matches("^[A-Za-z0-9_-]{22}$", invoice.LinkToken));
    }

    [Fact]
    public void Cancel_keeps_the_token_the_number_and_the_Line_items()
    {
        var invoice = LinkedInvoice(InvoiceStatus.Pending);
        var token = invoice.LinkToken;
        var before = (invoice.Number, string.Join(",", invoice.Items.Select(item => $"{item.Id}:{item.Name}:{item.Quantity}")));

        invoice.Cancel(TestDocumentDetails.Any);

        Assert.Equal((InvoiceStatus.Canceled, token), (invoice.Status, invoice.LinkToken));
        Assert.Equal(before, (invoice.Number, string.Join(",", invoice.Items.Select(item => $"{item.Id}:{item.Name}:{item.Quantity}"))));
    }

    [Fact]
    public void Reactivate_brings_only_a_Canceled_Invoice_back_to_Pending_with_the_link_stopped_and_the_token_kept()
    {
        var canceled = LinkedInvoice(InvoiceStatus.Pending);
        canceled.Cancel(TestDocumentDetails.Any);
        var token = canceled.LinkToken;
        var pending = LinkedInvoice(InvoiceStatus.Pending);
        var paid = LinkedInvoice(InvoiceStatus.Paid);

        foreach (var invoice in new[] { canceled, pending, paid })
        {
            invoice.Reactivate();
        }

        Assert.Equal(
            [(InvoiceStatus.Pending, 2, false), (InvoiceStatus.Pending, 0, true), (InvoiceStatus.Paid, 0, true)],
            new[] { canceled, pending, paid }.Select(invoice => (invoice.Status, invoice.Version, invoice.LinkExpiresAt is not null)));
        Assert.Equal(token, canceled.LinkToken);
    }

    // The status before the cancel is not kept: a Rejected Invoice comes back Pending, so the rejection is lost.
    [Fact]
    public void Cancel_then_Reactivate_brings_a_Rejected_Invoice_back_to_Pending_not_Rejected()
    {
        var invoice = LinkedInvoice(InvoiceStatus.Rejected);
        var token = invoice.LinkToken;

        invoice.Cancel(TestDocumentDetails.Any);
        invoice.Reactivate();

        Assert.Equal(
            (InvoiceStatus.Pending, (DateTimeOffset?)null, token, 2),
            (invoice.Status, invoice.LinkExpiresAt, invoice.LinkToken, invoice.Version));
    }

    [Fact]
    public void GenerateLink_after_Cancel_and_Reactivate_gives_the_same_token_for_7_days_from_now()
    {
        var invoice = LinkedInvoice(InvoiceStatus.Pending);
        var token = invoice.LinkToken;
        invoice.Cancel(TestDocumentDetails.Any);
        invoice.Reactivate();
        var later = GeneratedAt.AddHours(1);

        Assert.True(invoice.GenerateLink(later));

        Assert.Equal((InvoiceStatus.Pending, token, later.AddDays(7)), (invoice.Status, invoice.LinkToken, invoice.LinkExpiresAt));
    }

    // A Pending Invoice with a working link, then set to the status by reflection: Rejected and Paid come with later stories.
    private static Invoice LinkedInvoice(InvoiceStatus status)
    {
        var invoice = NewPendingInvoice();
        invoice.GenerateLink(GeneratedAt);
        typeof(Invoice).GetProperty(nameof(Invoice.Status))!.SetValue(invoice, status);
        return invoice;
    }
}