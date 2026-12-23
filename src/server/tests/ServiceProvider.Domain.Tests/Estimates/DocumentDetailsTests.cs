using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Domain.Tests.Estimates;

/// <summary>
/// The details an Estimate and an Invoice keep (BUG-054): none while open, a copy from the approval, the payment or the cancel, and
/// none again after Move to Active.
/// </summary>
public sealed class DocumentDetailsTests
{
    private const string Chicago = "America/Chicago";

    private static readonly DateTimeOffset UtcNow = new(2026, 12, 1, 18, 0, 0, TimeSpan.Zero);
    private static readonly DateOnly Today = new(2026, 12, 1);
    private static readonly EstimateLineItemInput Valve = new("Valve", 45m, CatalogItemType.Material, TaxStatus.NotTaxable, 2);
    private static readonly DocumentDetails First = new("Fix kitchen sink", "12 Main St", "Test Customer", "5552345678");
    private static readonly DocumentDetails Later = new("Fix bathroom sink", null, "Renamed Customer", null);

    [Fact]
    public void Of_reads_the_Job_and_the_Customers_first_phone_by_Position()
    {
        var (_, job, _) = NewJob(out var customer);

        Assert.Equal(First, DocumentDetails.Of(job, customer));
    }

    [Fact]
    public void Of_a_Customer_without_a_phone_and_a_Job_without_an_address_has_none()
    {
        var (_, job, _) = NewJob(out var customer);
        job.Update("Fix bathroom sink", null);
        customer.Update("Renamed Customer", "customer@example.com", [], [], null, null, null);

        Assert.Equal(Later, DocumentDetails.Of(job, customer));
    }

    [Fact]
    public void Of_refuses_another_Customer()
    {
        var (provider, job, _) = NewJob(out _);
        var other = NewCustomer(provider);

        Assert.Throws<ArgumentException>(() => DocumentDetails.Of(job, other));
    }

    [Fact]
    public void ToString_shows_no_personal_data() => Assert.Equal("DocumentDetails", First.ToString());

    [Fact]
    public void An_approval_keeps_the_details_and_a_later_cancel_keeps_those_of_the_approval()
    {
        var (_, job, estimate) = WithEstimate();

        estimate.Approve(UtcNow, Chicago, First);
        Assert.Equal(First, KeptBy(estimate));

        job.Cancel(Today, Later);
        Assert.Equal(EstimateStatus.Canceled, estimate.Status);
        Assert.Equal(First, KeptBy(estimate));
    }

    [Fact]
    public void A_rejection_keeps_nothing()
    {
        var (_, _, estimate) = WithEstimate();
        var (_, _, invoice) = WithInvoice();

        estimate.Reject("Too high", UtcNow, Chicago);
        invoice.Reject("Too high", UtcNow, Chicago);

        AssertKeepsNothing(estimate);
        AssertKeepsNothing(invoice);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public void A_cancel_keeps_the_details_of_an_open_document_and_Move_to_Active_clears_them(bool rejected)
    {
        var (_, estimateJob, estimate) = WithEstimate();
        var (_, invoiceJob, invoice) = WithInvoice();
        if (rejected)
        {
            estimate.Reject("Too high", UtcNow, Chicago);
            invoice.Reject("Too high", UtcNow, Chicago);
        }

        estimateJob.Cancel(Today, First);
        invoiceJob.Cancel(Today, Later);
        Assert.Equal(First, KeptBy(estimate));
        Assert.Equal(Later, new DocumentDetails(invoice.JobTitle!, invoice.Address, invoice.CustomerName!, invoice.CustomerPhone));

        estimateJob.MoveToActive();
        invoiceJob.MoveToActive();
        AssertKeepsNothing(estimate);
        AssertKeepsNothing(invoice);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public void A_payment_keeps_the_details_and_a_cancel_does_not_touch_them(bool inCash)
    {
        var (_, _, invoice) = WithInvoice();
        if (inCash)
        {
            invoice.PayInCash(UtcNow, Chicago, First);
        }
        else
        {
            invoice.Pay(UtcNow, Chicago, First);
        }

        invoice.Cancel(Later);

        Assert.Equal(InvoiceStatus.Paid, invoice.Status);
        Assert.Equal(First, new DocumentDetails(invoice.JobTitle!, invoice.Address, invoice.CustomerName!, invoice.CustomerPhone));
    }

    [Fact]
    public void The_Invoice_of_an_approval_keeps_none_and_the_cancel_of_the_Job_gives_it_its_own()
    {
        var (provider, job, estimate) = WithEstimate();
        estimate.Approve(UtcNow, Chicago, First);

        var invoice = Invoice.CreateFromEstimate(provider, job, estimate, UtcNow);
        AssertKeepsNothing(invoice);

        job.Cancel(Today, Later);
        Assert.Equal(("Test Customer", "Renamed Customer"), (estimate.CustomerName, invoice.CustomerName));
    }

    [Fact]
    public void A_refused_answer_keeps_what_the_document_had()
    {
        var (_, _, estimate) = WithEstimate();
        estimate.Approve(UtcNow, Chicago, First);
        var (_, _, invoice) = WithInvoice();
        invoice.Reject("Too high", UtcNow, Chicago);

        Assert.Throws<EstimateRuleException>(() => estimate.Approve(UtcNow, Chicago, Later));
        Assert.Throws<InvoiceRuleException>(() => invoice.Pay(UtcNow, Chicago, Later));

        Assert.Equal(First, KeptBy(estimate));
        AssertKeepsNothing(invoice);
    }

    private static DocumentDetails KeptBy(Estimate estimate) =>
        new(estimate.JobTitle!, estimate.Address, estimate.CustomerName!, estimate.CustomerPhone);

    private static void AssertKeepsNothing(Estimate estimate) =>
        Assert.Equal((null, null, null, null), (estimate.JobTitle, estimate.Address, estimate.CustomerName, estimate.CustomerPhone));

    private static void AssertKeepsNothing(Invoice invoice) =>
        Assert.Equal((null, null, null, null), (invoice.JobTitle, invoice.Address, invoice.CustomerName, invoice.CustomerPhone));

    private static (Provider Provider, Job Job, Estimate Estimate) WithEstimate()
    {
        var (provider, job, _) = NewJob(out var customer);
        return (provider, job, Estimate.Create(provider, job, customer, UtcNow, [Valve]));
    }

    private static (Provider Provider, Job Job, Invoice Invoice) WithInvoice()
    {
        var (provider, job, _) = NewJob(out var customer);
        return (provider, job, Invoice.Create(provider, job, customer, UtcNow, [Valve]));
    }

    private static (Provider Provider, Job Job, Guid CustomerId) NewJob(out Customer customer)
    {
        var provider = Provider.Create(Guid.NewGuid(), UtcNow, Chicago);
        customer = NewCustomer(provider);
        var job = Job.Create(
            provider.Id,
            customer.Id,
            UtcNow,
            Chicago,
            "12 Main St",
            "Fix kitchen sink",
            [new VisitInput(new DateOnly(2026, 12, 2), new TimeOnly(9, 0), new TimeOnly(10, 0), "Inspect the leak")]);
        return (provider, job, customer.Id);
    }

    private static Customer NewCustomer(Provider provider) =>
        Customer.Create(provider.Id, UtcNow, "Test Customer", "customer@example.com", ["5552345678", "5559998888"], [], null, null, null);
}