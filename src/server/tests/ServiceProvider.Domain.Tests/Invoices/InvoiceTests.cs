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

        // Story 5.4: the Invoice is canceled with the Job and comes back Pending, its version raised by each step.
        Assert.Equal((EstimateStatus.Draft, InvoiceStatus.Pending, 2), (estimate.Status, invoice.Status, invoice.Version));
        Assert.Same(invoice, job.Invoice);
        Assert.True(job.CanBeDeleted);
        job.GuardDelete();
    }

    // Story 5.2: an Invoice made directly in a Job, with no Estimate.
    [Fact]
    public void Create_makes_a_Pending_Invoice_at_version_0_with_the_money_the_copies_and_the_next_number_and_attaches_it_to_the_Job()
    {
        var (provider, job, customer) = NewJobWithoutDocuments();

        var invoice = Invoice.Create(provider, job, customer, LateEveningInLosAngeles, [Valve, Labor]);

        Assert.Equal((InvoiceStatus.Pending, 0, "I-0001"), (invoice.Status, invoice.Version, invoice.Number));
        Assert.Equal((provider.Id, job.Id), (invoice.ProviderId, invoice.JobId));
        Assert.Equal(
            ("Test Customer", "5552345678", "12 Main St", "Sales tax", 8.875m, 170.50m, 7.99m, 178.49m),
            (invoice.CustomerName, invoice.CustomerPhone, invoice.Address, invoice.TaxName, invoice.TaxRate, invoice.Subtotal, invoice.Tax, invoice.Total));
        Assert.Equal(
            [(0, "Valve", 45.00m, CatalogItemType.Material, TaxStatus.Taxable, 2), (1, "Labor", 80.50m, CatalogItemType.Service, TaxStatus.NotTaxable, 1)],
            invoice.Items.Select(item => (item.Position, item.Name, item.UnitPrice, item.Type, item.TaxStatus, item.Quantity)));
        Assert.All(invoice.Items, item => Assert.Equal(invoice.Id, item.InvoiceId));
        Assert.Equal(2, invoice.Items.Select(item => item.Id).Distinct().Count());
        Assert.Same(invoice, job.Invoice);
        Assert.Null(job.Estimate);
        Assert.Equal((1, 0), (provider.LastInvoiceNumber, provider.LastEstimateNumber));
    }

    [Fact]
    public void Create_dates_the_Invoice_in_the_Providers_time_zone_and_takes_the_next_number_on_the_Invoice_counter()
    {
        var (provider, job, customer) = NewJobWithoutDocuments();
        var (otherJob, otherCustomer) = NewJobFor(provider);

        var first = Invoice.Create(provider, job, customer, LateEveningInLosAngeles, [Labor]);
        var next = Invoice.Create(provider, otherJob, otherCustomer, LateEveningInLosAngeles, [Labor]);

        Assert.Equal(("I-0001", "I-0002"), (first.Number, next.Number));
        Assert.Equal(new DateOnly(2026, 12, 5), first.CreatedOn);
    }

    [Fact]
    public void Create_with_no_Taxable_item_has_no_tax_even_when_the_Provider_has_a_rate()
    {
        var (provider, job, customer) = NewJobWithoutDocuments();

        var invoice = Invoice.Create(provider, job, customer, Created, [Labor]);

        Assert.Equal((null, null, null), (invoice.TaxName, invoice.TaxRate, invoice.Tax));
        Assert.Equal((80.50m, 80.50m), (invoice.Subtotal, invoice.Total));
    }

    [Fact]
    public void Create_copies_no_phone_when_the_Customer_has_none()
    {
        var provider = Provider.Create(Guid.NewGuid(), Created, LosAngeles);
        var customer = Customer.Create(provider.Id, Created, "No Phone", "customer@example.com", [], [], null, null, null);
        var job = NewJob(provider, customer);

        var invoice = Invoice.Create(provider, job, customer, Created, [Labor]);

        Assert.Null(invoice.CustomerPhone);
    }

    public static TheoryData<string> CreateRefusals => new()
    {
        "canceled", "completed", "has an estimate", "has an invoice", "another Provider's Job", "another Provider's Customer", "another Job's Customer", "no items", "too many items", "bad name", "bad quantity", "taxable with no rate",
    };

    [Theory]
    [MemberData(nameof(CreateRefusals))]
    public void A_refused_Create_throws_before_the_number_is_taken(string refusal)
    {
        var (provider, job, customer) = NewJobWithoutDocuments();
        IReadOnlyList<EstimateLineItemInput> items = [Valve];
        switch (refusal)
        {
            case "canceled":
                job.Cancel(new DateOnly(2026, 12, 6));
                break;
            case "completed":
                job.Complete(new DateOnly(2026, 12, 6));
                break;
            case "has an estimate":
                Estimate.Create(provider, job, customer, Created, [Valve]);
                break;
            case "has an invoice":
                Invoice.Create(provider, job, customer, Created, [Valve]);
                break;
            case "another Provider's Job":
                // Its own Customer, but a Job of another Provider (only the Job's Provider differs).
                job = NewJob(Provider.Create(Guid.NewGuid(), Created, LosAngeles), customer);
                break;
            case "another Provider's Customer":
                // A Job of the Provider that names a Customer of another Provider (only the Customer's Provider differs).
                customer = Customer.Create(Guid.NewGuid(), Created, "Foreign", "foreign@example.com", ["5552345678"], [], null, null, null);
                job = NewJob(provider, customer);
                break;
            case "another Job's Customer":
                // Both are the Provider's own, but the Customer is not the Job's (only the Customer's id differs).
                customer = Customer.Create(provider.Id, Created, "Other", "other@example.com", ["5552345678"], [], null, null, null);
                break;
            case "no items":
                items = [];
                break;
            case "too many items":
                items = [.. Enumerable.Repeat(Valve, EstimateRules.MaxItems + 1)];
                break;
            case "bad name":
                items = [Valve with { Name = " " }];
                break;
            case "bad quantity":
                items = [Valve with { Quantity = 0 }];
                break;
            case "taxable with no rate":
                provider.UpdateTaxAndTimeZone(TaxSettings.Create(null, 0m), LosAngeles);
                break;
        }

        var before = (provider.LastInvoiceNumber, provider.Version);

        var thrown = Record.Exception(() => Invoice.Create(provider, job, customer, Created, items));

        // The exact type, so a throw for another reason (a stub, a null) fails the test.
        Assert.NotNull(thrown);
        Assert.Equal(
            refusal is "canceled" or "completed" or "has an estimate" or "has an invoice" ? typeof(InvalidOperationException) : typeof(ArgumentException),
            thrown.GetType());
        Assert.Equal(before, (provider.LastInvoiceNumber, provider.Version));
    }

    [Fact]
    public void A_Job_with_a_direct_Pending_Invoice_can_be_deleted()
    {
        var (provider, job, customer) = NewJobWithoutDocuments();
        Invoice.Create(provider, job, customer, Created, [Valve]);

        Assert.True(job.CanBeDeleted);
        job.GuardDelete();
    }

    private static (Provider Provider, Job Job, Customer Customer) NewJobWithoutDocuments()
    {
        var provider = Provider.Create(Guid.NewGuid(), Created, LosAngeles);
        provider.UpdateTaxAndTimeZone(TaxSettings.Create("Sales tax", 8.875m), LosAngeles);
        var (job, customer) = NewJobFor(provider);
        return (provider, job, customer);
    }

    private static (Job Job, Customer Customer) NewJobFor(Provider provider)
    {
        var customer = Customer.Create(provider.Id, Created, "Test Customer", "customer@example.com", ["5552345678"], [], null, null, null);
        return (NewJob(provider, customer), customer);
    }

    private static Job NewJob(Provider provider, Customer customer) =>
        Job.Create(
            provider.Id,
            customer.Id,
            Created,
            LosAngeles,
            "12 Main St",
            "Fix kitchen sink",
            [new VisitInput(new DateOnly(2026, 12, 20), new TimeOnly(9, 0), new TimeOnly(10, 0), "Fix the leak")]);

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