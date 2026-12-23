using NSubstitute;

using ServiceProvider.Application.Estimates.PublicEstimates;
using ServiceProvider.Application.Estimates.PublicEstimates.AnswerEstimate;
using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Application.Tests.Estimates.PublicEstimates.AnswerEstimate;

/// <summary>
/// The Invoice made by an approval (Story 5.1, Design Note 5.1-T1, section 2): made from the Estimate and added before the one
/// save; nothing loaded or added for a Reject or a refused answer; no second Invoice for a Job that has one (decision 1); a Job
/// gone after the lookup saves nothing.
/// </summary>
public sealed partial class AnswerEstimateCommandHandlerTests
{
    public static TheoryData<string> NoInvoiceCases => new() { "reject", "stale version", "already answered", "canceled", "expired link" };

    [Fact]
    public async Task Approve_makes_the_Pending_Invoice_from_the_Estimate_and_adds_it_before_the_one_save()
    {
        var (provider, job, estimate) = StoredWithSource();
        Invoice? added = null;
        _repository.AddInvoice(Arg.Do<Invoice>(invoice => added = invoice));

        var result = await HandleAsync(EstimateAnswer.Approve, estimate.Version);

        Assert.Equal(AnswerEstimateOutcome.Answered, result.Outcome);
        Assert.NotNull(added);
        Assert.Equal(
            (InvoiceStatus.Pending, "I-0001", new DateOnly(2026, 12, 5), job.Id, estimate.Total, 1),
            (added.Status, added.Number, added.CreatedOn, added.JobId, added.Total, provider.LastInvoiceNumber));
        Assert.Same(added, job.Invoice);
        Received.InOrder(() =>
        {
            _repository.AddInvoice(Arg.Any<Invoice>());
            _repository.SaveChangesAsync(Arg.Any<CancellationToken>());
        });
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Theory]
    [MemberData(nameof(NoInvoiceCases))]
    public async Task A_Reject_or_a_refused_answer_loads_no_source_and_adds_no_Invoice(string kind)
    {
        var (_, job, estimate) = StoredWithSource();
        var version = estimate.Version;
        switch (kind)
        {
            case "already answered":
                estimate.Approve(Now.AddHours(-1), LosAngeles, TestDocumentDetails.Any);
                break;
            case "canceled":
                job.Cancel(new DateOnly(2026, 12, 1), TestDocumentDetails.Any);
                break;
            case "expired link":
                typeof(Estimate).GetProperty(nameof(Estimate.LinkExpiresAt))!.SetValue(estimate, Now);
                break;
        }

        await HandleAsync(kind == "reject" ? EstimateAnswer.Reject : EstimateAnswer.Approve, kind == "stale version" ? version + 1 : version);

        await _repository.DidNotReceive().FindInvoiceSourceAsync(Arg.Any<Estimate>(), Arg.Any<CancellationToken>());
        _repository.DidNotReceive().AddInvoice(Arg.Any<Invoice>());
        Assert.Null(job.Invoice);
    }

    [Fact]
    public async Task Approve_of_a_Job_that_already_has_an_Invoice_saves_the_answer_and_adds_no_second_Invoice()
    {
        var (provider, job, estimate) = StoredWithSource();
        estimate.Approve(Now.AddDays(-2), LosAngeles, TestDocumentDetails.Any);
        var first = Invoice.CreateFromEstimate(provider, job, estimate, Now.AddDays(-2));
        job.Cancel(new DateOnly(2026, 12, 4), TestDocumentDetails.Any);
        job.MoveToActive();
        estimate.GenerateLink(Now.AddDays(-1));

        var result = await HandleAsync(EstimateAnswer.Approve, estimate.Version);

        Assert.Equal(AnswerEstimateOutcome.Answered, result.Outcome);
        Assert.Equal(EstimateStatus.Approved, estimate.Status);
        Assert.Same(first, job.Invoice);
        Assert.Equal(1, provider.LastInvoiceNumber);
        _repository.DidNotReceive().AddInvoice(Arg.Any<Invoice>());
        _repository.Received(1).AddEvent(Arg.Is<EstimateEvent>(added => added.Type == EstimateEventType.EstimateApproved));
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Approve_whose_Job_is_gone_after_the_lookup_is_link_expired_and_saves_nothing()
    {
        var (_, _, estimate) = StoredWithSource();
        var version = estimate.Version;
        _repository.FindInvoiceSourceAsync(estimate, Arg.Any<CancellationToken>()).Returns((InvoiceSource?)null);
        _repository.FindByTokenAsync(Token, Arg.Any<CancellationToken>()).Returns(new PublicEstimateTarget(estimate, LosAngeles, CurrentDetails), (PublicEstimateTarget?)null);

        var result = await HandleAsync(EstimateAnswer.Approve, version);

        Assert.Equal(AnswerEstimateOutcome.LinkExpired, result.Outcome);
        Assert.Equal((EstimateStatus.Draft, version), (estimate.Status, estimate.Version));
        _repository.DidNotReceive().AddInvoice(Arg.Any<Invoice>());
        await AssertNotSavedAsync();
    }

    // A Draft with a working link of a Provider in Los Angeles (no tax), found by the token, with its Provider and Job as the
    // source of the Invoice.
    private (Provider Provider, Job Job, Estimate Estimate) StoredWithSource()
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
            "Fix kitchen sink",
            [new VisitInput(new DateOnly(2026, 12, 20), new TimeOnly(9, 0), new TimeOnly(10, 0), "Fix the leak")]);
        var estimate = Estimate.Create(provider, job, customer, created, [new EstimateLineItemInput("Valve", 45m, CatalogItemType.Material, TaxStatus.NotTaxable, 2)]);
        estimate.GenerateLink(Now.AddDays(-1));
        _repository.FindByTokenAsync(Token, Arg.Any<CancellationToken>()).Returns(new PublicEstimateTarget(estimate, LosAngeles, CurrentDetails));
        _repository.FindInvoiceSourceAsync(estimate, Arg.Any<CancellationToken>()).Returns(new InvoiceSource(provider, job));
        return (provider, job, estimate);
    }
}