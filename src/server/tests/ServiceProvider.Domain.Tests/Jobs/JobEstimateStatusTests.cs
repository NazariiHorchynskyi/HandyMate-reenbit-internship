using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Domain.Tests.Jobs;

/// <summary>
/// The Estimate follows its Job (Story 4.1, Design Note 4.1-T1, section 2, step 7): <see cref="Job.Cancel"/> sets it to
/// Canceled, <see cref="Job.MoveToActive"/> brings a Canceled one back to Draft, and the Job's own version rises by 1 as before:
/// an Estimate never raises <see cref="Job.Version"/>.
/// </summary>
public sealed class JobEstimateStatusTests
{
    private static readonly DateTimeOffset UtcNow = new(2026, 12, 1, 18, 0, 0, TimeSpan.Zero);
    private static readonly DateOnly Today = new(2026, 12, 1);

    [Fact]
    public void Making_an_Estimate_does_not_change_the_Job_version()
    {
        var (job, _) = JobWithEstimate();

        Assert.Equal(0, job.Version);
    }

    [Fact]
    public void Cancel_sets_the_Estimate_to_Canceled_and_raises_the_Job_version_once()
    {
        var (job, estimate) = JobWithEstimate();

        job.Cancel(Today, TestDocumentDetails.Any);

        Assert.Equal(JobStatus.Canceled, job.Status);
        Assert.Equal(EstimateStatus.Canceled, estimate.Status);
        Assert.Equal(1, job.Version);
        Assert.Equal(1, estimate.Version);
    }

    [Fact]
    public void Move_to_Active_brings_a_Canceled_Estimate_back_to_Draft()
    {
        var (job, estimate) = JobWithEstimate();
        job.Cancel(Today, TestDocumentDetails.Any);

        job.MoveToActive();

        Assert.Equal(JobStatus.Active, job.Status);
        Assert.Equal(EstimateStatus.Draft, estimate.Status);
        Assert.Equal(2, job.Version);
        Assert.Equal(2, estimate.Version);
    }

    [Fact]
    public void The_Line_items_and_number_do_not_change_with_the_status()
    {
        var (job, estimate) = JobWithEstimate();
        var items = estimate.Items.Select(item => (item.Id, item.Name, item.Quantity)).ToList();

        job.Cancel(Today, TestDocumentDetails.Any);
        job.MoveToActive();

        Assert.Equal("E-0001", estimate.Number);
        Assert.Equal(items, estimate.Items.Select(item => (item.Id, item.Name, item.Quantity)));
    }

    [Fact]
    public void A_refused_Cancel_leaves_the_Estimate_alone()
    {
        var (job, estimate) = JobWithEstimate();
        job.Cancel(Today, TestDocumentDetails.Any);

        Assert.Throws<JobStatusRuleException>(() => job.Cancel(Today, TestDocumentDetails.Any));

        Assert.Equal(EstimateStatus.Canceled, estimate.Status);
        Assert.Equal(1, estimate.Version);
    }

    [Fact]
    public void An_Active_Job_with_a_Draft_Estimate_can_be_deleted()
    {
        var (job, _) = JobWithEstimate();

        Assert.True(job.CanBeDeleted);
        job.GuardDelete();
    }

    [Fact]
    public void A_Canceled_Job_with_its_Estimate_cannot_be_deleted()
    {
        var (job, _) = JobWithEstimate();
        job.Cancel(Today, TestDocumentDetails.Any);

        Assert.False(job.CanBeDeleted);
        Assert.Equal(JobRule.Locked, Assert.Throws<JobRuleException>(job.GuardDelete).Rule);
    }

    // Story 4.12 (Design Note 4.12-T1): Cancel job cancels the Estimate whatever the Customer answered.
    [Theory]
    [InlineData(EstimateStatus.Draft)]
    [InlineData(EstimateStatus.Approved)]
    [InlineData(EstimateStatus.NotApproved)]
    public void Cancel_sets_an_Estimate_in_any_status_to_Canceled_and_raises_its_version_by_1(EstimateStatus status)
    {
        var (job, estimate) = JobWithEstimate(status);
        var version = estimate.Version;

        job.Cancel(Today, TestDocumentDetails.Any);

        Assert.Equal((EstimateStatus.Canceled, version + 1), (estimate.Status, estimate.Version));
    }

    // Story 4.12 (Design Note 4.12-T1): Complete (Epic 8) leaves the Estimate as it is.
    [Theory]
    [InlineData(EstimateStatus.Draft)]
    [InlineData(EstimateStatus.Approved)]
    [InlineData(EstimateStatus.NotApproved)]
    public void Complete_leaves_the_Estimates_status_and_version_as_they_were(EstimateStatus status)
    {
        var (job, estimate) = JobWithEstimate(status);
        var before = Snapshot(estimate);

        job.Complete(Today);

        Assert.Equal(JobStatus.Completed, job.Status);
        Assert.Equal(before, Snapshot(estimate));
    }

    // Story 4.12 (Design Note 4.12-T1): a refused status change never reaches the cascade.
    [Fact]
    public void A_refused_Move_to_Active_or_Complete_leaves_the_Estimate_alone()
    {
        var (active, approved) = JobWithEstimate(EstimateStatus.Approved);
        Assert.Throws<JobStatusRuleException>(active.MoveToActive);
        Assert.Equal((EstimateStatus.Approved, 1), (approved.Status, approved.Version));

        var (canceled, estimate) = JobWithEstimate();
        canceled.Cancel(Today, TestDocumentDetails.Any);
        Assert.Throws<JobStatusRuleException>(() => canceled.Complete(Today));
        Assert.Equal((EstimateStatus.Canceled, 1), (estimate.Status, estimate.Version));
    }

    [Fact]
    public void A_Job_without_an_Estimate_still_cancels_and_moves_to_Active()
    {
        var provider = Provider.Create(Guid.NewGuid(), UtcNow, "America/Chicago");
        var job = NewJob(provider, Guid.NewGuid());

        job.Cancel(Today, TestDocumentDetails.Any);
        job.MoveToActive();

        Assert.Null(job.Estimate);
        Assert.Equal(2, job.Version);
    }

    private static (EstimateStatus, int, string?, DateTimeOffset?, DateOnly?, DateOnly?, string?) Snapshot(Estimate estimate) =>
        (estimate.Status, estimate.Version, estimate.LinkToken, estimate.LinkExpiresAt, estimate.ApprovedOn, estimate.NotApprovedOn, estimate.CustomerComment);

    // The Estimate has a working link before it is answered, as on the Customer's page.
    private static (Job Job, Estimate Estimate) JobWithEstimate(EstimateStatus status)
    {
        var (job, estimate) = JobWithEstimate();
        estimate.GenerateLink(UtcNow);
        switch (status)
        {
            case EstimateStatus.Approved:
                estimate.Approve(UtcNow, "America/Chicago", TestDocumentDetails.Any);
                break;
            case EstimateStatus.NotApproved:
                estimate.Reject("Can you do it for less?", UtcNow, "America/Chicago");
                break;
            case EstimateStatus.Draft:
                break;
            default:
                throw new ArgumentOutOfRangeException(nameof(status), status, "Only Draft, Approved and NotApproved are set up here.");
        }

        return (job, estimate);
    }

    private static (Job Job, Estimate Estimate) JobWithEstimate()
    {
        var provider = Provider.Create(Guid.NewGuid(), UtcNow, "America/Chicago");
        provider.UpdateTaxAndTimeZone(TaxSettings.Create("Sales tax", 8.875m), "America/Chicago");
        var customer = Customer.Create(provider.Id, UtcNow, "Linda Carter", "linda@example.com", ["5552345678"], [], null, null, null);
        var job = NewJob(provider, customer.Id);
        var estimate = Estimate.Create(
            provider,
            job,
            customer,
            UtcNow,
            [new EstimateLineItemInput("Valve", 45m, CatalogItemType.Material, TaxStatus.Taxable, 2)]);
        return (job, estimate);
    }

    private static Job NewJob(Provider provider, Guid customerId) =>
        Job.Create(
            provider.Id,
            customerId,
            UtcNow,
            "America/Chicago",
            null,
            "Fix kitchen sink",
            [new VisitInput(new DateOnly(2026, 12, 2), new TimeOnly(9, 0), new TimeOnly(10, 0), "Inspect the leak")]);
}