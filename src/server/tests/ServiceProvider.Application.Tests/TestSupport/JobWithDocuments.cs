using NSubstitute;

using ServiceProvider.Application.Jobs;
using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Application.Tests.TestSupport;

/// <summary>
/// A Job of a Provider in Chicago with its Estimate, its Invoice or both, as the domain makes them (Story 6.7, live updates T1): for
/// the tests of the live-update hints of a Job action (cancel, move to Active, delete) and of an Invoice's own edit and delete, and
/// <see cref="Found"/>, the repository that finds the Job.
/// </summary>
internal static class JobWithDocuments
{
    private const string Chicago = "America/Chicago";

    /// <summary>A Job with a Draft Estimate (the delete guard lets it go with the Job).</summary>
    public static (Job Job, Estimate Estimate) WithDraftEstimate(DateTimeOffset created)
    {
        var (provider, customer, job) = NewJob(created);
        var estimate = Estimate.Create(provider, job, customer, created, Items());
        return (job, estimate);
    }

    /// <summary>A Job with a Pending Invoice made directly (the delete guard lets it go with the Job).</summary>
    public static (Job Job, Invoice Invoice) WithPendingInvoice(DateTimeOffset created)
    {
        var (_, job, invoice) = PendingInvoiceOf(created);
        return (job, invoice);
    }

    /// <summary>The same Pending Invoice with its Provider, for the Invoice's own edit and delete.</summary>
    public static (Provider Provider, Job Job, Invoice Invoice) PendingInvoiceOf(DateTimeOffset created)
    {
        var (provider, customer, job) = NewJob(created);
        var invoice = Invoice.Create(provider, job, customer, created, Items());
        return (provider, job, invoice);
    }

    /// <summary>An Active Job with an Approved Estimate and no Invoice yet, with its Provider (Add invoice again, Story 5.8).</summary>
    public static (Provider Provider, Job Job, Estimate Estimate) ApprovedEstimateOf(DateTimeOffset created)
    {
        var (provider, customer, job) = NewJob(created);
        var estimate = Estimate.Create(provider, job, customer, created, Items());
        estimate.GenerateLink(created);
        estimate.Approve(created.AddMinutes(1), Chicago);
        return (provider, job, estimate);
    }

    /// <summary>An Active Job with an Approved Estimate and the Pending Invoice made on approval.</summary>
    public static (Job Job, Estimate Estimate, Invoice Invoice) WithApprovedEstimateAndInvoice(DateTimeOffset created)
    {
        var (provider, job, estimate) = ApprovedEstimateOf(created);
        var invoice = Invoice.CreateFromEstimate(provider, job, estimate, created.AddMinutes(1));
        return (job, estimate, invoice);
    }

    /// <summary>The same Job once the Customer paid its Invoice: the payment completes the Job, as the Customer's Pay does.</summary>
    public static (Job Job, Estimate Estimate, Invoice Invoice) CompletedWithPaidInvoice(DateTimeOffset created)
    {
        var (job, estimate, invoice) = WithApprovedEstimateAndInvoice(created);
        invoice.GenerateLink(created.AddMinutes(2));
        invoice.Pay(created.AddMinutes(3), Chicago);
        job.Complete(invoice.PaidOn!.Value);
        return (job, estimate, invoice);
    }

    /// <summary>The repository finds <paramref name="job"/> by its id, and nothing for any other id.</summary>
    public static void Found(IJobRepository repository, Job job)
    {
        ArgumentNullException.ThrowIfNull(repository);
        ArgumentNullException.ThrowIfNull(job);
        repository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(call => call.Arg<Guid>() == job.Id ? job : null);
    }

    private static (Provider Provider, Customer Customer, Job Job) NewJob(DateTimeOffset created)
    {
        var provider = Provider.Create(Guid.NewGuid(), created, Chicago);
        var customer = Customer.Create(provider.Id, created, "Test Customer", "customer@example.com", ["5552345678"], [], null, null, null);
        var visitDay = DateOnly.FromDateTime(created.UtcDateTime).AddDays(3);
        var job = Job.Create(
            provider.Id,
            customer.Id,
            created,
            Chicago,
            "12 Main St",
            "Fix kitchen sink",
            [new VisitInput(visitDay, new TimeOnly(9, 0), new TimeOnly(10, 0), "Inspect the leak")]);
        return (provider, customer, job);
    }

    private static EstimateLineItemInput[] Items() =>
        [new EstimateLineItemInput("Valve", 45m, CatalogItemType.Material, TaxStatus.NotTaxable, 2)];
}