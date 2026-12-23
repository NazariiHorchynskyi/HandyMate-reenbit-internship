using ServiceProvider.Domain.Estimates;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Domain.Tests.Estimates;

/// <summary>
/// Generate link on an Estimate (Story 4.6, Design Note 4.6-T1, sections 2 and 4): a new token on the first Generate, nothing
/// changed while the link works, the same token with a new 7 days after it has expired, and only on a Draft. Edit keeps the
/// link; Cancel (review of PR #426) and Move to Active (the BA's decision, 4 Dec 2026) clear its time and keep the token.
/// </summary>
public sealed partial class EstimateTests
{
    private const string TokenPattern = "^[A-Za-z0-9_-]{22}$";

    [Fact]
    public void A_new_Estimate_has_no_link_and_GenerateLink_on_it_sets_a_22_character_URL_safe_token_and_now_plus_7_days()
    {
        var estimate = NewDraft();
        Assert.Null(estimate.LinkToken);
        Assert.Null(estimate.LinkExpiresAt);

        var changed = estimate.GenerateLink(UtcNow);

        Assert.True(changed);
        Assert.Matches(TokenPattern, estimate.LinkToken!);
        Assert.Equal(UtcNow.AddDays(7), estimate.LinkExpiresAt);
    }

    [Fact]
    public void Two_Estimates_get_different_tokens()
    {
        var (provider, job, customer) = Given();
        var first = Estimate.Create(provider, job, customer, UtcNow, [Valve]);
        var second = Estimate.Create(provider, NewJob(provider, customer), customer, UtcNow, [Valve]);

        first.GenerateLink(UtcNow);
        second.GenerateLink(UtcNow);

        Assert.NotEqual(first.LinkToken, second.LinkToken);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(60)]
    [InlineData((7 * 24 * 60) - 1)]
    public void GenerateLink_again_while_the_link_works_changes_nothing(int minutesLater)
    {
        var estimate = NewDraft();
        estimate.GenerateLink(UtcNow);
        var before = (estimate.LinkToken, estimate.LinkExpiresAt, Snapshot(estimate));

        var changed = estimate.GenerateLink(UtcNow.AddMinutes(minutesLater));

        Assert.False(changed);
        Assert.Equal(before, (estimate.LinkToken, estimate.LinkExpiresAt, Snapshot(estimate)));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(1)]
    [InlineData(30 * 24 * 60)]
    public void GenerateLink_after_7_days_keeps_the_token_and_starts_a_new_7_days_from_now(int minutesAfterExpiry)
    {
        var estimate = NewDraft();
        estimate.GenerateLink(UtcNow);
        var token = estimate.LinkToken;
        var before = Snapshot(estimate);
        var later = UtcNow.AddDays(7).AddMinutes(minutesAfterExpiry);

        var changed = estimate.GenerateLink(later);

        Assert.True(changed);
        Assert.Equal(token, estimate.LinkToken);
        Assert.Equal(later.AddDays(7), estimate.LinkExpiresAt);
        Assert.Equal(before, Snapshot(estimate));
        Assert.Equal(("E-0001", EstimateStatus.Draft, 0), (estimate.Number, estimate.Status, estimate.Version));
    }

    [Theory]
    [InlineData(EstimateStatus.Approved)]
    [InlineData(EstimateStatus.NotApproved)]
    [InlineData(EstimateStatus.Canceled)]
    public void GenerateLink_on_an_Estimate_that_is_not_a_Draft_breaks_the_not_Draft_rule_and_changes_nothing(EstimateStatus status)
    {
        var estimate = NewDraft();
        SetStatus(estimate, status);
        var before = Snapshot(estimate);

        var exception = Assert.Throws<EstimateRuleException>(() => estimate.GenerateLink(UtcNow));

        Assert.Equal(EstimateRule.NotDraft, exception.Rule);
        Assert.Null(estimate.LinkToken);
        Assert.Null(estimate.LinkExpiresAt);
        Assert.Equal(before, Snapshot(estimate));
    }

    [Fact]
    public void Update_keeps_the_token_and_its_time()
    {
        var (provider, job, customer) = Given();
        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve]);
        estimate.GenerateLink(UtcNow);
        var link = (estimate.LinkToken, estimate.LinkExpiresAt);

        estimate.Update(provider, UtcNow.AddHours(1), [Labor]);

        Assert.Equal(link, (estimate.LinkToken, estimate.LinkExpiresAt));
        Assert.Equal(1, estimate.Version);
    }

    // Review of PR #426: a Canceled Estimate's link stops working at once, as after Move to Active.
    [Fact]
    public void Cancel_clears_the_link_time_keeps_the_token_and_Generate_is_refused()
    {
        var (provider, job, customer) = Given();
        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve]);
        estimate.GenerateLink(UtcNow);
        var token = estimate.LinkToken;

        job.Cancel(new DateOnly(2026, 12, 1), TestDocumentDetails.Any);

        Assert.Equal(EstimateStatus.Canceled, estimate.Status);
        Assert.Equal(token, estimate.LinkToken);
        Assert.Null(estimate.LinkExpiresAt);
        Assert.False(DocumentRules.IsLinkWorking(estimate.LinkExpiresAt, UtcNow));
        Assert.Throws<EstimateRuleException>(() => estimate.GenerateLink(UtcNow.AddHours(1)));
        Assert.Equal((token, (DateTimeOffset?)null), (estimate.LinkToken, estimate.LinkExpiresAt));
    }

    [Fact]
    public void Cancel_of_an_Estimate_that_never_had_a_link_leaves_it_without_one()
    {
        var (provider, job, customer) = Given();
        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve]);

        job.Cancel(new DateOnly(2026, 12, 1), TestDocumentDetails.Any);

        Assert.Equal(((string?)null, (DateTimeOffset?)null), (estimate.LinkToken, estimate.LinkExpiresAt));
    }

    [Fact]
    public void Move_to_Active_clears_the_link_time_and_keeps_the_token_and_the_next_Generate_gives_the_same_token_for_7_days()
    {
        var (provider, job, customer) = Given();
        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve]);
        estimate.GenerateLink(UtcNow);
        var token = estimate.LinkToken;
        job.Cancel(new DateOnly(2026, 12, 1), TestDocumentDetails.Any);

        job.MoveToActive();

        Assert.Equal(EstimateStatus.Draft, estimate.Status);
        Assert.Equal(token, estimate.LinkToken);
        Assert.Null(estimate.LinkExpiresAt);
        Assert.Equal("E-0001", estimate.Number);

        // Within the first 7 days: the link no longer works, so Generate starts a new 7 days from now.
        var later = UtcNow.AddHours(2);
        Assert.True(estimate.GenerateLink(later));
        Assert.Equal(token, estimate.LinkToken);
        Assert.Equal(later.AddDays(7), estimate.LinkExpiresAt);
    }

    [Fact]
    public void Move_to_Active_of_an_Estimate_that_never_had_a_link_leaves_it_without_one_and_the_next_Generate_makes_one()
    {
        var (provider, job, customer) = Given();
        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve]);
        job.Cancel(new DateOnly(2026, 12, 1), TestDocumentDetails.Any);

        job.MoveToActive();

        Assert.Null(estimate.LinkToken);
        Assert.Null(estimate.LinkExpiresAt);
        Assert.True(estimate.GenerateLink(UtcNow));
        Assert.Matches(TokenPattern, estimate.LinkToken!);
        Assert.Equal(UtcNow.AddDays(7), estimate.LinkExpiresAt);
    }

    private static Estimate NewDraft()
    {
        var (provider, job, customer) = Given();
        return Estimate.Create(provider, job, customer, UtcNow, [Valve]);
    }
}