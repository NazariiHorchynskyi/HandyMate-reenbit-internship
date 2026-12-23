using ServiceProvider.Domain.Estimates;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Domain.Tests.Estimates;

/// <summary>
/// The Customer's answer (Stories 4.8 and 4.9, Design Note 4.8-T1, decision 3): Approve or Reject a Draft, the day in the
/// Provider's time zone, the comment rule, one event, and no second answer. Move to Active clears the answer (decision 9).
/// </summary>
public sealed partial class EstimateTests
{
    private const string LosAngeles = "America/Los_Angeles";

    // 07:30 UTC on Dec 6 is 11:30 PM on Dec 5 in Los Angeles (PST, UTC-8).
    private static readonly DateTimeOffset LateEveningInLosAngeles = new(2026, 12, 6, 7, 30, 0, TimeSpan.Zero);

    public static TheoryData<string?> RefusedComments => new() { null, "", "   ", "\n\n", new string('a', 1001), " " + new string('a', 1001) + " " };

    [Fact]
    public void Approve_makes_a_Draft_Approved_on_the_Providers_day_raises_the_version_keeps_the_link_and_gives_one_event()
    {
        var estimate = NewDraft();
        estimate.GenerateLink(UtcNow);
        var (token, expiresAt, version) = (estimate.LinkToken, estimate.LinkExpiresAt, estimate.Version);

        var approved = estimate.Approve(LateEveningInLosAngeles, LosAngeles, TestDocumentDetails.Any);

        Assert.Equal(EstimateStatus.Approved, estimate.Status);
        Assert.Equal(new DateOnly(2026, 12, 5), estimate.ApprovedOn);
        Assert.Equal((null, null), (estimate.NotApprovedOn, estimate.CustomerComment));
        Assert.Equal(version + 1, estimate.Version);
        Assert.Equal((token, expiresAt), (estimate.LinkToken, estimate.LinkExpiresAt));
        Assert.Equal(
            (EstimateEventType.EstimateApproved, estimate.Id, estimate.ProviderId, LateEveningInLosAngeles, new DateOnly(2026, 12, 5), (string?)null),
            (approved.Type, approved.EstimateId, approved.ProviderId, approved.OccurredAt, approved.On, approved.Comment));
        Assert.NotEqual(Guid.Empty, approved.Id);
    }

    [Fact]
    public void Reject_makes_a_Draft_NotApproved_on_the_Providers_day_with_the_comment_trimmed_and_gives_one_event_with_it()
    {
        var estimate = NewDraft();
        var version = estimate.Version;

        var rejected = estimate.Reject("  Can you do $150?\n ", LateEveningInLosAngeles, LosAngeles);

        Assert.Equal(EstimateStatus.NotApproved, estimate.Status);
        Assert.Equal((new DateOnly(2026, 12, 5), "Can you do $150?"), (estimate.NotApprovedOn, estimate.CustomerComment));
        Assert.Null(estimate.ApprovedOn);
        Assert.Equal(version + 1, estimate.Version);
        Assert.Equal(
            (EstimateEventType.EstimateNotApproved, estimate.Id, new DateOnly(2026, 12, 5), "Can you do $150?"),
            (rejected.Type, rejected.EstimateId, rejected.On, rejected.Comment));
    }

    [Theory]
    [InlineData(0, "2026-12-05")]
    [InlineData(29, "2026-12-05")]
    [InlineData(30, "2026-12-06")]
    public void The_day_of_an_answer_is_the_Providers_day_not_the_UTC_day(int minutesLater, string expected)
    {
        var approved = NewDraft();
        var rejected = NewDraft();
        var now = LateEveningInLosAngeles.AddMinutes(minutesLater);

        approved.Approve(now, LosAngeles, TestDocumentDetails.Any);
        rejected.Reject("Too much", now, LosAngeles);

        Assert.Equal(DateOnly.Parse(expected, System.Globalization.CultureInfo.InvariantCulture), approved.ApprovedOn);
        Assert.Equal(DateOnly.Parse(expected, System.Globalization.CultureInfo.InvariantCulture), rejected.NotApprovedOn);
    }

    [Theory]
    [MemberData(nameof(RefusedComments))]
    public void Reject_with_a_blank_or_too_long_comment_throws_and_changes_nothing(string? comment)
    {
        var estimate = NewDraft();
        var before = Snapshot(estimate);

        Assert.Throws<ArgumentException>(() => estimate.Reject(comment, UtcNow, Chicago));

        Assert.Equal(before, Snapshot(estimate));
        Assert.Equal((null, null), (estimate.NotApprovedOn, estimate.CustomerComment));
    }

    [Theory]
    [InlineData(1000, "")]
    [InlineData(1000, "  \n")]
    [InlineData(1, "")]
    public void Reject_keeps_up_to_1000_characters_after_trimming_and_line_breaks_inside(int length, string around)
    {
        var estimate = NewDraft();
        var text = length == 1 ? "a" : "a\n" + new string('b', length - 5) + "\r\nc";

        estimate.Reject(around + text + around, UtcNow, Chicago);

        Assert.Equal(text, estimate.CustomerComment);
        Assert.Equal(length, estimate.CustomerComment!.Length);
    }

    [Theory]
    [InlineData(true, true)]
    [InlineData(true, false)]
    [InlineData(false, true)]
    [InlineData(false, false)]
    public void An_answered_Estimate_cannot_be_answered_again_and_nothing_changes(bool firstApprove, bool thenApprove)
    {
        var estimate = NewDraft();
        Answer(estimate, firstApprove);
        var before = (Snapshot(estimate), estimate.ApprovedOn, estimate.NotApprovedOn, estimate.CustomerComment);

        var refused = Assert.Throws<EstimateRuleException>(() => Answer(estimate, thenApprove, UtcNow.AddDays(1)));

        Assert.Equal(EstimateRule.AlreadyAnswered, refused.Rule);
        Assert.Equal(before, (Snapshot(estimate), estimate.ApprovedOn, estimate.NotApprovedOn, estimate.CustomerComment));
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public void A_Canceled_Estimate_cannot_be_answered(bool approve)
    {
        var (provider, job, customer) = Given();
        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve]);
        job.Cancel(new DateOnly(2026, 12, 1), TestDocumentDetails.Any);
        var before = Snapshot(estimate);

        var refused = Assert.Throws<EstimateRuleException>(() => Answer(estimate, approve));

        Assert.Equal(EstimateRule.NotDraft, refused.Rule);
        Assert.Equal(before, Snapshot(estimate));
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public void Cancel_keeps_the_answer_and_Move_to_Active_clears_it(bool approve)
    {
        var (provider, job, customer) = Given();
        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve]);
        Answer(estimate, approve);
        var answer = (estimate.ApprovedOn, estimate.NotApprovedOn, estimate.CustomerComment);

        job.Cancel(new DateOnly(2026, 12, 1), TestDocumentDetails.Any);
        Assert.Equal(answer, (estimate.ApprovedOn, estimate.NotApprovedOn, estimate.CustomerComment));

        job.MoveToActive();
        Assert.Equal(EstimateStatus.Draft, estimate.Status);
        Assert.Equal((null, null, null), (estimate.ApprovedOn, estimate.NotApprovedOn, estimate.CustomerComment));
    }

    [Fact]
    public void After_an_answer_the_Estimate_can_be_neither_edited_nor_deleted()
    {
        var estimate = NewDraft();
        estimate.Approve(UtcNow, Chicago, TestDocumentDetails.Any);

        Assert.Equal(EstimateRule.NotDraft, Assert.Throws<EstimateRuleException>(estimate.GuardDraft).Rule);
    }

    private static EstimateEvent Answer(Estimate estimate, bool approve, DateTimeOffset? utcNow = null) =>
        approve ? estimate.Approve(utcNow ?? UtcNow, Chicago, TestDocumentDetails.Any) : estimate.Reject("Can you do $150?", utcNow ?? UtcNow, Chicago);
}