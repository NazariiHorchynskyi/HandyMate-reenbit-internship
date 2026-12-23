using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Domain.Tests.Jobs;

/// <summary>
/// The Invoice follows its Job (Story 5.4, Design Note 5.4-T1): <see cref="Job.Cancel"/> cancels it and stops its link,
/// <see cref="Job.MoveToActive"/> brings it back to Pending with the link still stopped, <see cref="Job.Complete"/> leaves it, and a
/// refused status change never reaches it. The Invoice raises its own version, never <see cref="Job.Version"/>.
/// </summary>
public sealed class JobInvoiceStatusTests
{
    private const string TimeZone = "America/Chicago";
    private static readonly DateTimeOffset UtcNow = new(2026, 12, 1, 18, 0, 0, TimeSpan.Zero);
    private static readonly DateOnly Today = new(2026, 12, 1);

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public void Cancel_sets_a_Pending_Invoice_to_Canceled_stops_its_link_keeps_the_token_and_number_and_raises_its_version_by_1(bool fromEstimate)
    {
        var (job, invoice) = JobWithLinkedInvoice(fromEstimate);
        var token = invoice.LinkToken;

        job.Cancel(Today, TestDocumentDetails.Any);

        Assert.Equal(
            (InvoiceStatus.Canceled, (DateTimeOffset?)null, token, "I-0001", 1),
            (invoice.Status, invoice.LinkExpiresAt, invoice.LinkToken, invoice.Number, invoice.Version));
        Assert.Equal(1, job.Version);
        if (fromEstimate)
        {
            Assert.Equal(EstimateStatus.Canceled, job.Estimate!.Status);
        }
    }

    // BUG-054: open documents show the Job's title and address, so an edit of them is a new version of the document.
    [Theory]
    [InlineData("Another title", null, 1)]
    [InlineData(null, "9 New Rd", 1)]
    [InlineData(null, null, 0)]
    public void An_edit_of_the_title_or_the_address_raises_the_version_of_a_Pending_Invoice(string? title, string? address, int raisedBy)
    {
        var (job, invoice) = JobWithLinkedInvoice(fromEstimate: false);
        var before = invoice.Version;

        job.Update(title ?? job.Description, address ?? job.Address);

        Assert.Equal(before + raisedBy, invoice.Version);
    }

    [Fact]
    public void Move_to_Active_brings_the_Canceled_Invoice_back_to_Pending_with_the_link_stopped_and_Complete_leaves_it()
    {
        var (job, invoice) = JobWithLinkedInvoice(fromEstimate: true);
        var token = invoice.LinkToken;
        job.Cancel(Today, TestDocumentDetails.Any);
        Assert.Equal((InvoiceStatus.Canceled, 1), (invoice.Status, invoice.Version));

        job.MoveToActive();

        Assert.Equal(
            (InvoiceStatus.Pending, (DateTimeOffset?)null, token, "I-0001", 2),
            (invoice.Status, invoice.LinkExpiresAt, invoice.LinkToken, invoice.Number, invoice.Version));
        Assert.Equal((EstimateStatus.Draft, 2), (job.Estimate!.Status, job.Version));

        job.Complete(Today);

        Assert.Equal((InvoiceStatus.Pending, 2), (invoice.Status, invoice.Version));
    }

    [Fact]
    public void A_refused_Cancel_or_Move_to_Active_leaves_the_Invoice_alone()
    {
        var (job, invoice) = JobWithLinkedInvoice(fromEstimate: false);
        Assert.Throws<JobStatusRuleException>(job.MoveToActive);
        Assert.Equal((InvoiceStatus.Pending, 0), (invoice.Status, invoice.Version));

        job.Cancel(Today, TestDocumentDetails.Any);
        Assert.Equal((InvoiceStatus.Canceled, 1), (invoice.Status, invoice.Version));

        Assert.Throws<JobStatusRuleException>(() => job.Cancel(Today, TestDocumentDetails.Any));
        Assert.Equal((InvoiceStatus.Canceled, 1), (invoice.Status, invoice.Version));
    }

    // An Active Job with a Paid Invoice does not happen before Epic 8, so the status is set by reflection.
    [Fact]
    public void Cancel_job_leaves_a_Paid_Invoice_as_it_is_with_its_link_and_version()
    {
        var (job, invoice) = JobWithLinkedInvoice(fromEstimate: false);
        typeof(Invoice).GetProperty(nameof(Invoice.Status))!.SetValue(invoice, InvoiceStatus.Paid);
        var link = (invoice.LinkToken, invoice.LinkExpiresAt);

        job.Cancel(Today, TestDocumentDetails.Any);

        Assert.Equal((InvoiceStatus.Paid, 0), (invoice.Status, invoice.Version));
        Assert.Equal(link, (invoice.LinkToken, invoice.LinkExpiresAt));
        Assert.Equal((JobStatus.Canceled, 1), (job.Status, job.Version));
    }

    // A Pending Invoice with a working link: made directly in the Job (Story 5.2) or from its approved Estimate (Story 5.1).
    private static (Job Job, Invoice Invoice) JobWithLinkedInvoice(bool fromEstimate)
    {
        var provider = Provider.Create(Guid.NewGuid(), UtcNow, TimeZone);
        provider.UpdateTaxAndTimeZone(TaxSettings.Create("Sales tax", 8.875m), TimeZone);
        var customer = Customer.Create(provider.Id, UtcNow, "Sample Customer", "customer@example.com", ["5552345678"], [], null, null, null);
        var job = Job.Create(
            provider.Id,
            customer.Id,
            UtcNow,
            TimeZone,
            null,
            "Fix kitchen sink",
            [new VisitInput(new DateOnly(2026, 12, 2), new TimeOnly(9, 0), new TimeOnly(10, 0), "Inspect the leak")]);
        EstimateLineItemInput[] items = [new("Valve", 45m, CatalogItemType.Material, TaxStatus.Taxable, 2)];

        Invoice invoice;
        if (fromEstimate)
        {
            var estimate = Estimate.Create(provider, job, customer, UtcNow, items);
            estimate.GenerateLink(UtcNow);
            estimate.Approve(UtcNow, TimeZone, TestDocumentDetails.Any);
            invoice = Invoice.CreateFromEstimate(provider, job, estimate, UtcNow);
        }
        else
        {
            invoice = Invoice.Create(provider, job, customer, UtcNow, items);
        }

        invoice.GenerateLink(UtcNow);
        return (job, invoice);
    }
}