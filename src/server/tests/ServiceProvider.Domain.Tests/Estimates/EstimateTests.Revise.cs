using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Domain.Tests.Estimates;

/// <summary>
/// Revise a Not approved Estimate (Story 4.11, Design Note 4.11-T1, decision 2): only a Not approved one, every check before
/// anything changes, the Line items replaced with the current Settings, back to Draft with the answer day cleared, the same
/// link for a new 7 days and the version raised by 1; the token, the comment, the number and the copies stay.
/// </summary>
public sealed partial class EstimateTests
{
    private const string RejectComment = "Can you do $150?";

    [Fact]
    public void Revise_replaces_the_Line_items_makes_a_Draft_clears_the_answer_day_starts_a_new_7_days_and_raises_the_version_by_1()
    {
        var (provider, estimate) = NewRejected();
        var oldIds = estimate.Items.Select(item => item.Id).ToArray();
        var (token, version) = (estimate.LinkToken, estimate.Version);
        var later = UtcNow.AddDays(2);

        estimate.Revise(provider, later, [Labor with { Quantity = 2 }, Valve with { Name = "  Pipe  " }]);

        Assert.Equal(EstimateStatus.Draft, estimate.Status);
        Assert.Equal(["Labor", "Pipe"], estimate.Items.Select(item => item.Name));
        Assert.Equal([0, 1], estimate.Items.Select(item => item.Position));
        Assert.Empty(estimate.Items.Select(item => item.Id).Intersect(oldIds));
        Assert.All(estimate.Items, item => Assert.Equal(estimate.Id, item.EstimateId));
        Assert.Equal((251m, 7.99m, 258.99m), (estimate.Subtotal, estimate.Tax, estimate.Total));
        Assert.Equal(((DateOnly?)null, (DateOnly?)null), (estimate.ApprovedOn, estimate.NotApprovedOn));
        Assert.Equal(later.AddDays(7), estimate.LinkExpiresAt);
        Assert.Equal(token, estimate.LinkToken);
        Assert.Equal(version + 1, estimate.Version);
    }

    [Fact]
    public void Revise_keeps_the_token_the_comment_the_number_the_day_no_details_the_Job_and_the_Providers_number_and_version()
    {
        var (provider, job, customer) = Given(phones: ["(555) 234-5678"], address: "12 Main St");
        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve]);
        estimate.GenerateLink(UtcNow);
        estimate.Reject(RejectComment, UtcNow, Chicago);
        var token = estimate.LinkToken;
        var providerBefore = (provider.Version, provider.LastEstimateNumber);
        var jobVersion = job.Version;

        estimate.Revise(provider, UtcNow.AddDays(1), [Labor]);

        Assert.Equal(token, estimate.LinkToken);
        Assert.Equal(RejectComment, estimate.CustomerComment);
        Assert.Equal(("E-0001", new DateOnly(2026, 12, 1)), (estimate.Number, estimate.CreatedOn));
        Assert.Equal((null, null, null), (estimate.CustomerName, estimate.CustomerPhone, estimate.Address));
        Assert.Equal((job.Id, provider.Id), (estimate.JobId, estimate.ProviderId));
        Assert.Same(estimate, job.Estimate);
        Assert.Equal(providerBefore, (provider.Version, provider.LastEstimateNumber));
        Assert.Equal(jobVersion, job.Version);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(60)]
    [InlineData((7 * 24 * 60) + 1)]
    public void Revise_starts_a_new_7_days_from_now_whether_the_old_link_still_works_or_not(int minutesLater)
    {
        var (provider, estimate) = NewRejected();
        var now = UtcNow.AddMinutes(minutesLater);

        estimate.Revise(provider, now, [Valve]);

        Assert.Equal(now.AddDays(7), estimate.LinkExpiresAt);
        Assert.True(DocumentRules.IsLinkWorking(estimate.LinkExpiresAt, now));
    }

    [Fact]
    public void Revise_with_the_same_items_as_stored_is_allowed_and_still_makes_a_Draft_with_a_new_7_days_and_version_plus_1()
    {
        var (provider, estimate) = NewRejected();
        var (total, version) = (estimate.Total, estimate.Version);
        var later = UtcNow.AddHours(3);

        estimate.Revise(provider, later, [Valve]);

        Assert.Equal((EstimateStatus.Draft, version + 1, total), (estimate.Status, estimate.Version, estimate.Total));
        Assert.Equal(later.AddDays(7), estimate.LinkExpiresAt);
    }

    [Fact]
    public void Revise_works_out_the_money_with_the_Providers_current_tax_settings()
    {
        var (provider, estimate) = NewRejected();
        provider.UpdateTaxAndTimeZone(TaxSettings.Create("VAT", 20m), Chicago);

        estimate.Revise(provider, UtcNow, [Valve, Labor]);

        Assert.Equal(("VAT", 20m), (estimate.TaxName, estimate.TaxRate));
        Assert.Equal((170.5m, 18m, 188.5m), (estimate.Subtotal, estimate.Tax, estimate.Total));
    }

    [Theory]
    [InlineData(EstimateStatus.Draft)]
    [InlineData(EstimateStatus.Approved)]
    [InlineData(EstimateStatus.Canceled)]
    public void Revise_of_an_Estimate_that_is_not_NotApproved_breaks_the_not_revisable_rule_before_the_items_and_changes_nothing(EstimateStatus status)
    {
        var (provider, job, customer) = Given();
        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve]);
        estimate.GenerateLink(UtcNow);
        if (status == EstimateStatus.Approved)
        {
            estimate.Approve(UtcNow, Chicago, TestDocumentDetails.Any);
        }
        else if (status == EstimateStatus.Canceled)
        {
            job.Cancel(new DateOnly(2026, 12, 1), TestDocumentDetails.Any);
        }

        var before = FullSnapshot(estimate);

        var exception = Assert.Throws<EstimateRuleException>(() => estimate.Revise(provider, UtcNow.AddHours(1), []));

        Assert.Equal(EstimateRule.NotRevisable, exception.Rule);
        Assert.Equal(before, FullSnapshot(estimate));
    }

    [Fact]
    public void GuardRevisable_lets_a_NotApproved_Estimate_pass()
    {
        var (_, estimate) = NewRejected();

        estimate.GuardRevisable();

        Assert.Equal(EstimateStatus.NotApproved, estimate.Status);
    }

    [Theory]
    [InlineData(EstimateStatus.Draft)]
    [InlineData(EstimateStatus.Approved)]
    [InlineData(EstimateStatus.Canceled)]
    public void GuardRevisable_refuses_every_other_status_with_the_not_revisable_rule(EstimateStatus status)
    {
        var estimate = NewDraft();
        SetStatus(estimate, status);

        Assert.Equal(EstimateRule.NotRevisable, Assert.Throws<EstimateRuleException>(estimate.GuardRevisable).Rule);
    }

    [Theory]
    [MemberData(nameof(RefusedEdits))]
    public void A_refused_Revise_changes_nothing_and_keeps_the_old_Line_items_the_answer_and_the_link(string kind)
    {
        var (provider, estimate) = kind == "taxable with rate 0" ? NewRejected(taxRate: 0m, item: Labor) : NewRejected(item: Labor);
        var before = FullSnapshot(estimate);
        var providerBefore = (provider.Version, provider.LastEstimateNumber);
        IReadOnlyList<EstimateLineItemInput> items = kind switch
        {
            "none" => [],
            "too many" => [.. Enumerable.Repeat(Labor, EstimateRules.MaxItems + 1)],
            "bad name" => [Labor, Labor with { Name = "  " }],
            "bad price" => [Labor with { UnitPrice = 1.005m }],
            "bad quantity" => [Labor with { Quantity = 1000 }],
            _ => [Labor, Valve],
        };

        Assert.Throws<ArgumentException>(() => estimate.Revise(provider, UtcNow.AddHours(1), items));

        Assert.Equal(before, FullSnapshot(estimate));
        Assert.Equal(providerBefore, (provider.Version, provider.LastEstimateNumber));
    }

    [Fact]
    public void Revise_by_another_Provider_is_refused_and_changes_nothing()
    {
        var (_, estimate) = NewRejected();
        var before = FullSnapshot(estimate);
        var (other, _, _) = Given();

        Assert.Throws<ArgumentException>(() => estimate.Revise(other, UtcNow, [Labor]));

        Assert.Equal(before, FullSnapshot(estimate));
    }

    [Fact]
    public void A_revised_Estimate_is_a_Draft_again_the_next_Reject_replaces_the_comment_and_edit_and_Generate_link_work()
    {
        var (provider, estimate) = NewRejected();
        estimate.Revise(provider, UtcNow.AddHours(1), [Valve with { UnitPrice = 40m }]);
        var link = (estimate.LinkToken, estimate.LinkExpiresAt);

        estimate.GuardDraft();
        Assert.False(estimate.GenerateLink(UtcNow.AddHours(2)));
        Assert.Equal(link, (estimate.LinkToken, estimate.LinkExpiresAt));
        estimate.Update(provider, UtcNow.AddHours(2), [Valve with { UnitPrice = 35m }]);
        estimate.Reject("Is $140 ok?", UtcNow.AddHours(3), Chicago);

        Assert.Equal((EstimateStatus.NotApproved, "Is $140 ok?", 4), (estimate.Status, estimate.CustomerComment, estimate.Version));
    }

    // A Draft with its link, rejected by the Customer from it at UtcNow: NotApproved at version 1.
    private static (Provider Provider, Estimate Estimate) NewRejected(decimal taxRate = DefaultRate, EstimateLineItemInput? item = null)
    {
        var (provider, job, customer) = Given(taxRate: taxRate);
        var estimate = Estimate.Create(provider, job, customer, UtcNow, [item ?? Valve]);
        estimate.GenerateLink(UtcNow);
        estimate.Reject(RejectComment, UtcNow, Chicago);
        return (provider, estimate);
    }

    // The snapshot of the items and money with the link and the answer.
    private static string FullSnapshot(Estimate estimate) => string.Join(
        "|",
        Snapshot(estimate),
        estimate.LinkToken,
        estimate.LinkExpiresAt,
        estimate.ApprovedOn,
        estimate.NotApprovedOn,
        estimate.CustomerComment);
}