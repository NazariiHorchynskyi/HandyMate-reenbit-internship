using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Domain.Tests.Invoices;

/// <summary>
/// The Invoice made on approval (Story 5.1, Design Note 5.1-T1): Pending at version 0, a copy of the approved Estimate, the
/// Provider's own Invoice number, the day in the Provider's time zone, one per Job, every check before the number is taken, and
/// a Pending Invoice goes with its Job (decision 3).
/// </summary>
public sealed partial class InvoiceTests
{
    private const string LosAngeles = "America/Los_Angeles";

    // 07:30 UTC on Dec 6 is 11:30 PM on Dec 5 in Los Angeles (PST, UTC-8).
    private static readonly DateTimeOffset LateEveningInLosAngeles = new(2026, 12, 6, 7, 30, 0, TimeSpan.Zero);
    private static readonly DateTimeOffset Created = new(2026, 12, 1, 18, 0, 0, TimeSpan.Zero);
    private static readonly EstimateLineItemInput Valve = new("Valve", 45m, CatalogItemType.Material, TaxStatus.Taxable, 2);
    private static readonly EstimateLineItemInput Labor = new("Labor", 80.5m, CatalogItemType.Service, TaxStatus.NotTaxable, 1);

    [Fact]
    public void CreateFromEstimate_makes_a_Pending_Invoice_at_version_0_with_a_copy_of_the_approved_Estimate_and_attaches_it_to_the_Job()
    {
        var (provider, job, estimate) = Approved();

        var invoice = Invoice.CreateFromEstimate(provider, job, estimate, LateEveningInLosAngeles);

        Assert.Equal((InvoiceStatus.Pending, 0, "I-0001"), (invoice.Status, invoice.Version, invoice.Number));
        Assert.Equal((provider.Id, job.Id), (invoice.ProviderId, invoice.JobId));
        Assert.Equal(
            ("Test Customer", "5552345678", "12 Main St", "Sales tax", 8.875m, 170.50m, 7.99m, 178.49m),
            (invoice.CustomerName, invoice.CustomerPhone, invoice.Address, invoice.TaxName, invoice.TaxRate, invoice.Subtotal, invoice.Tax, invoice.Total));
        Assert.Equal(
            (estimate.TaxName, estimate.TaxRate, estimate.Subtotal, estimate.Tax, estimate.Total),
            (invoice.TaxName, invoice.TaxRate, invoice.Subtotal, invoice.Tax, invoice.Total));
        Assert.Equal(
            estimate.Items.Select(item => (item.Position, item.Name, item.UnitPrice, item.Type, item.TaxStatus, item.Quantity)),
            invoice.Items.Select(item => (item.Position, item.Name, item.UnitPrice, item.Type, item.TaxStatus, item.Quantity)));
        Assert.All(invoice.Items, item => Assert.Equal(invoice.Id, item.InvoiceId));
        Assert.Empty(invoice.Items.Select(item => item.Id).Intersect(estimate.Items.Select(item => item.Id)));
        Assert.Same(invoice, job.Invoice);
        Assert.Equal(EstimateStatus.Approved, estimate.Status);
    }

    [Fact]
    public void The_Invoice_number_is_the_Providers_next_on_its_own_counter_and_the_day_is_the_Providers_day()
    {
        var (provider, job, estimate) = Approved();
        var second = ApprovedJob(provider);

        var first = Invoice.CreateFromEstimate(provider, job, estimate, LateEveningInLosAngeles);
        var next = Invoice.CreateFromEstimate(provider, second.Job, second.Estimate, LateEveningInLosAngeles);

        Assert.Equal(("I-0001", "I-0002"), (first.Number, next.Number));
        Assert.Equal((2, 2), (provider.LastInvoiceNumber, provider.LastEstimateNumber));
        Assert.Equal(new DateOnly(2026, 12, 5), first.CreatedOn);
        Assert.Equal(estimate.ApprovedOn, first.CreatedOn);
    }

    public static TheoryData<string> Refusals => new() { "not approved", "has an invoice", "another Provider" };

    [Theory]
    [MemberData(nameof(Refusals))]
    public void A_refused_Invoice_throws_before_the_number_is_taken(string refusal)
    {
        var (provider, job, estimate) = refusal == "not approved" ? Draft() : Approved();
        if (refusal == "has an invoice")
        {
            Invoice.CreateFromEstimate(provider, job, estimate, LateEveningInLosAngeles);
        }

        var owner = refusal == "another Provider" ? Provider.Create(Guid.NewGuid(), Created, LosAngeles) : provider;
        var before = (owner.LastInvoiceNumber, owner.Version, job.Invoice);

        var thrown = Record.Exception(() => Invoice.CreateFromEstimate(owner, job, estimate, LateEveningInLosAngeles));

        // The exact type and rule, so a throw for another reason (a stub, a null, a missing date) fails the test.
        var expected = refusal switch
        {
            "not approved" => (typeof(InvalidOperationException), "An Invoice is made only from an Approved Estimate."),
            "has an invoice" => (typeof(InvalidOperationException), "The Job already has an Invoice."),
            _ => (typeof(ArgumentException), "The Job and the Estimate must be the Provider's own, and the Estimate the Job's. (Parameter 'job')"),
        };
        Assert.NotNull(thrown);
        Assert.Equal(expected, (thrown.GetType(), thrown.Message));
        Assert.Equal(before, (owner.LastInvoiceNumber, owner.Version, job.Invoice));
    }

    [Fact]
    public void A_Job_with_a_Draft_Estimate_and_a_Pending_Invoice_after_Cancel_and_Move_to_Active_keeps_the_Invoice_and_can_be_deleted()
    {
        var (provider, job, estimate) = Approved();
        var invoice = Invoice.CreateFromEstimate(provider, job, estimate, LateEveningInLosAngeles);

        job.Cancel(new DateOnly(2026, 12, 6));
        job.MoveToActive();

        Assert.Equal((EstimateStatus.Draft, InvoiceStatus.Pending, 0), (estimate.Status, invoice.Status, invoice.Version));
        Assert.Same(invoice, job.Invoice);
        Assert.True(job.CanBeDeleted);
        job.GuardDelete();
    }

    private static (Provider Provider, Job Job, Estimate Estimate) Approved()
    {
        var (provider, job, estimate) = Draft();
        estimate.Approve(LateEveningInLosAngeles, LosAngeles);
        return (provider, job, estimate);
    }

    private static (Provider Provider, Job Job, Estimate Estimate) Draft()
    {
        var provider = Provider.Create(Guid.NewGuid(), Created, LosAngeles);
        provider.UpdateTaxAndTimeZone(TaxSettings.Create("Sales tax", 8.875m), LosAngeles);
        var (job, estimate) = NewJobWithEstimate(provider);
        return (provider, job, estimate);
    }

    private static (Job Job, Estimate Estimate) ApprovedJob(Provider provider)
    {
        var (job, estimate) = NewJobWithEstimate(provider);
        estimate.Approve(LateEveningInLosAngeles, LosAngeles);
        return (job, estimate);
    }

    private static (Job Job, Estimate Estimate) NewJobWithEstimate(Provider provider)
    {
        var customer = Customer.Create(provider.Id, Created, "Test Customer", "customer@example.com", ["5552345678"], [], null, null, null);
        var job = Job.Create(
            provider.Id,
            customer.Id,
            Created,
            LosAngeles,
            "12 Main St",
            "Fix kitchen sink",
            [new VisitInput(new DateOnly(2026, 12, 20), new TimeOnly(9, 0), new TimeOnly(10, 0), "Fix the leak")]);
        var estimate = Estimate.Create(provider, job, customer, Created, [Valve, Labor]);
        return (job, estimate);
    }
}