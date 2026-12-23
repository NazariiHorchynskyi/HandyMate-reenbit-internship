using System.Globalization;

using NSubstitute;

using ServiceProvider.Application.Estimates;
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
/// The Customer's answer from the link (Design Note 4.8-T1, section 2): the order of the checks (token shape, lookup, Canceled,
/// already answered, a Draft needs a working link, a stale version, the comment last), one event and one save, a lost save tried again
/// while only the Provider's version moved, and a lost save.
/// </summary>
public sealed partial class AnswerEstimateCommandHandlerTests
{
    private const string Token = "AbCdEfGhIjKlMnOpQrSt-_";
    private const string LosAngeles = "America/Los_Angeles";

    /// <summary>The Job title the token lookup joins in, copied onto the notification (Story 6.7).</summary>
    private const string JobTitle = "Fix kitchen sink";

    // What the Job and its Customer say now, which the answer keeps and its notification copies.
    private static readonly DocumentDetails CurrentDetails = new(JobTitle, "9 New Rd", "Renamed Customer", "5550001111");

    // What they say at the second load, after an edit in between: a retried answer uses these, never the first load's.
    private static readonly DocumentDetails LaterDetails = new("Fix bathroom sink", "7 Later St", "Later Customer", "5552223333");

    // 07:30 UTC on Dec 6 is 11:30 PM on Dec 5 in Los Angeles.
    private static readonly DateTimeOffset Now = new(2026, 12, 6, 7, 30, 0, TimeSpan.Zero);

    private readonly IPublicEstimateRepository _repository = Substitute.For<IPublicEstimateRepository>();
    private readonly IPublicEstimateReader _reader = Substitute.For<IPublicEstimateReader>();
    private readonly AnswerEstimateCommandHandler _handler;

    public AnswerEstimateCommandHandlerTests()
    {
        _handler = new AnswerEstimateCommandHandler(_repository, _reader, new FixedClock(Now));
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(EstimateSaveResult.Saved);
        _reader.FindAsync(Token, Arg.Any<CancellationToken>()).Returns(new PublicEstimateRecord(EstimateStatus.Approved, null, View()));
    }

    public static TheoryData<EstimateAnswer> Answers => new() { EstimateAnswer.Approve, EstimateAnswer.Reject };

    [Theory]
    [InlineData("")]
    [InlineData("short")]
    [InlineData("AbCdEfGhIjKlMnOpQrSt-_X")]
    [InlineData("AbCdEfGhIjKlMnOpQrSt-+")]
    public async Task A_badly_shaped_token_is_link_expired_without_a_lookup(string token)
    {
        var result = await _handler.HandleAsync(new AnswerEstimateCommand(token, EstimateAnswer.Approve, 0), CancellationToken.None);

        Assert.Equal(AnswerEstimateOutcome.LinkExpired, result.Outcome);
        Assert.Empty(_repository.ReceivedCalls());
    }

    [Theory]
    [MemberData(nameof(Answers))]
    public async Task An_unknown_token_is_link_expired(EstimateAnswer answer)
    {
        var result = await HandleAsync(answer, 0);

        Assert.Equal(AnswerEstimateOutcome.LinkExpired, result.Outcome);
        await AssertNotSavedAsync();
    }

    [Theory]
    [MemberData(nameof(Answers))]
    public async Task A_Canceled_Estimate_is_canceled_whatever_the_comment(EstimateAnswer answer)
    {
        var (estimate, job) = Stored();
        job.Cancel(new DateOnly(2026, 12, 1), TestDocumentDetails.Any);

        var result = await HandleAsync(answer, estimate.Version, comment: "");

        Assert.Equal(AnswerEstimateOutcome.Canceled, result.Outcome);
        await AssertNotSavedAsync();
    }

    [Theory]
    [InlineData(true, EstimateAnswer.Approve)]
    [InlineData(true, EstimateAnswer.Reject)]
    [InlineData(false, EstimateAnswer.Approve)]
    [InlineData(false, EstimateAnswer.Reject)]
    public async Task An_answered_Estimate_is_already_answered_with_the_saved_answer_also_with_an_old_version_or_an_expired_link(bool approved, EstimateAnswer second)
    {
        var (estimate, _) = StoredUntil(Now.AddDays(-30));
        var oldVersion = estimate.Version;
        _ = approved ? estimate.Approve(Now, LosAngeles, TestDocumentDetails.Any) : estimate.Reject("Can you do $150?", Now, LosAngeles);

        var result = await HandleAsync(second, oldVersion, comment: "");

        Assert.Equal(AnswerEstimateOutcome.AlreadyAnswered, result.Outcome);
        Assert.Equal(
            approved ? new PublicEstimateAnswer(new DateOnly(2026, 12, 5), null, null) : new PublicEstimateAnswer(null, new DateOnly(2026, 12, 5), "Can you do $150?"),
            result.Answer);
        await AssertNotSavedAsync();
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    [InlineData(null)]
    public async Task A_Draft_at_or_past_its_expiry_or_without_one_is_link_expired_before_the_version_and_the_comment(int? ticksFromNow)
    {
        var (estimate, _) = StoredUntil(ticksFromNow is { } ticks ? Now.AddTicks(ticks) : null);

        var approve = await HandleAsync(EstimateAnswer.Approve, estimate.Version + 1);
        var reject = await HandleAsync(EstimateAnswer.Reject, estimate.Version, comment: " ");

        Assert.Equal((AnswerEstimateOutcome.LinkExpired, AnswerEstimateOutcome.LinkExpired), (approve.Outcome, reject.Outcome));
        Assert.Equal(EstimateStatus.Draft, estimate.Status);
        await AssertNotSavedAsync();
    }

    [Theory]
    [MemberData(nameof(Answers))]
    public async Task A_stale_version_is_changed_elsewhere_before_the_comment(EstimateAnswer answer)
    {
        var (estimate, _) = Stored();

        var older = await HandleAsync(answer, estimate.Version - 1, comment: "");
        var newer = await HandleAsync(answer, estimate.Version + 1, comment: "");

        Assert.Equal((AnswerEstimateOutcome.ChangedElsewhere, AnswerEstimateOutcome.ChangedElsewhere), (older.Outcome, newer.Outcome));
        Assert.Equal(EstimateStatus.Draft, estimate.Status);
        await AssertNotSavedAsync();
    }

    [Theory]
    [InlineData(null, EstimateErrorCodes.CommentRequired)]
    [InlineData("  \n ", EstimateErrorCodes.CommentRequired)]
    [InlineData("1001", EstimateErrorCodes.CommentTooLong)]
    public async Task A_rejection_with_a_bad_comment_is_invalid_on_comment_and_nothing_changes(string? comment, string code)
    {
        var (estimate, _) = Stored();

        var result = await HandleAsync(EstimateAnswer.Reject, estimate.Version, comment == "1001" ? new string('a', 1001) : comment);

        Assert.Equal(AnswerEstimateOutcome.Invalid, result.Outcome);
        Assert.Equal([new EstimateError(code, "comment")], result.Errors);
        Assert.Equal(EstimateStatus.Draft, estimate.Status);
        await AssertNotSavedAsync();
    }

    [Fact]
    public async Task Approve_saves_once_with_one_EstimateApproved_event_on_the_Providers_day_and_returns_the_view_read_back()
    {
        var (estimate, _) = Stored();
        var version = estimate.Version;

        var result = await HandleAsync(EstimateAnswer.Approve, version, comment: "ignored");

        Assert.Equal(AnswerEstimateOutcome.Answered, result.Outcome);
        Assert.Equal("E-0001", result.View!.Number);
        Assert.Equal((EstimateStatus.Approved, new DateOnly(2026, 12, 5), version + 1), (estimate.Status, estimate.ApprovedOn, estimate.Version));
        Assert.Null(estimate.CustomerComment);
        _repository.Received(1).AddEvent(Arg.Is<EstimateEvent>(added =>
            added.Type == EstimateEventType.EstimateApproved && added.EstimateId == estimate.Id && added.On == new DateOnly(2026, 12, 5)));
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Reject_saves_once_with_one_EstimateNotApproved_event_and_the_comment_trimmed()
    {
        var (estimate, _) = Stored();

        var result = await HandleAsync(EstimateAnswer.Reject, estimate.Version, "  Can you do $150?\n");

        Assert.Equal(AnswerEstimateOutcome.Answered, result.Outcome);
        Assert.Equal((EstimateStatus.NotApproved, new DateOnly(2026, 12, 5), "Can you do $150?"), (estimate.Status, estimate.NotApprovedOn, estimate.CustomerComment));
        _repository.Received(1).AddEvent(Arg.Is<EstimateEvent>(added =>
            added.Type == EstimateEventType.EstimateNotApproved && added.Comment == "Can you do $150?"));
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    // The answer is saved but its read-back finds nothing (the row went away in between): the Customer is told it is answered,
    // with the answer just saved, as the next tap would; not "changed elsewhere", which would ask to answer again.
    [Theory]
    [InlineData(EstimateAnswer.Approve, "2026-12-05", null, null)]
    [InlineData(EstimateAnswer.Reject, null, "2026-12-05", "Can you do $150?")]
    public async Task A_saved_answer_whose_read_back_finds_nothing_is_already_answered_with_the_answer_just_saved(
        EstimateAnswer answer, string? approvedOn, string? notApprovedOn, string? comment)
    {
        var (estimate, _) = Stored();
        _reader.FindAsync(Token, Arg.Any<CancellationToken>()).Returns((PublicEstimateRecord?)null);

        var result = await HandleAsync(answer, estimate.Version, "  Can you do $150?");

        Assert.Equal(AnswerEstimateOutcome.AlreadyAnswered, result.Outcome);
        Assert.Equal(
            new PublicEstimateAnswer(approvedOn is null ? null : DateOnly.Parse(approvedOn, CultureInfo.InvariantCulture), notApprovedOn is null ? null : DateOnly.Parse(notApprovedOn, CultureInfo.InvariantCulture), comment),
            result.Answer);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Theory]
    [MemberData(nameof(Answers))]
    public async Task A_lost_save_whose_re_read_is_answered_is_already_answered_with_the_winners_answer(EstimateAnswer answer)
    {
        var (estimate, _) = Stored();
        var (winner, _) = NewEstimate(Now.AddDays(1));
        winner.Approve(Now, LosAngeles, TestDocumentDetails.Any);
        _repository.FindByTokenAsync(Token, Arg.Any<CancellationToken>())
            .Returns(new PublicEstimateTarget(estimate, LosAngeles, CurrentDetails), new PublicEstimateTarget(winner, LosAngeles, CurrentDetails));
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(EstimateSaveResult.ChangedElsewhere);

        var result = await HandleAsync(answer, estimate.Version, "Too much");

        Assert.Equal(AnswerEstimateOutcome.AlreadyAnswered, result.Outcome);
        Assert.Equal(new PublicEstimateAnswer(new DateOnly(2026, 12, 5), null, null), result.Answer);
    }

    // The Estimate itself was edited between the load and the save: the next attempt fails the version check, so it is changed
    // elsewhere after one save, with no second event and no Invoice for the edited Estimate (review of PR #490).
    [Theory]
    [MemberData(nameof(Answers))]
    public async Task A_lost_save_whose_re_read_is_an_edited_Draft_with_a_working_link_is_changed_elsewhere_without_a_second_try(EstimateAnswer answer)
    {
        var (estimate, _) = Stored();
        var (edited, _) = NewEstimate(Now.AddDays(1));
        typeof(Estimate).GetProperty(nameof(Estimate.Version))!.SetValue(edited, estimate.Version + 1);
        _repository.FindByTokenAsync(Token, Arg.Any<CancellationToken>())
            .Returns(new PublicEstimateTarget(estimate, LosAngeles, CurrentDetails), new PublicEstimateTarget(edited, LosAngeles, CurrentDetails));
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(EstimateSaveResult.ChangedElsewhere);

        var result = await HandleAsync(answer, estimate.Version);

        Assert.Equal(AnswerEstimateOutcome.ChangedElsewhere, result.Outcome);
        Assert.Equal((EstimateStatus.Draft, (DateOnly?)null), (edited.Status, edited.ApprovedOn));
        _repository.Received(1).AddEvent(Arg.Any<EstimateEvent>());
        await _repository.DidNotReceive().FindInvoiceSourceAsync(edited, Arg.Any<CancellationToken>());
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    // Only the Provider's version moved (a profile, Tax settings, an Estimate or another approval saved in between): the next
    // attempt loads again, answers the Estimate as it is now and saves (review of PR #490).
    [Theory]
    [MemberData(nameof(Answers))]
    public async Task A_save_lost_to_the_Provider_alone_is_tried_again_and_saved_with_one_event(EstimateAnswer answer)
    {
        var notifications = RecordNotifications();
        var (first, _) = Stored();
        var (provider, again, job) = NewEstimateOf(Now.AddDays(1));
        _repository.FindByTokenAsync(Token, Arg.Any<CancellationToken>())
            .Returns(new PublicEstimateTarget(first, LosAngeles, CurrentDetails), new PublicEstimateTarget(again, LosAngeles, LaterDetails));
        _repository.FindInvoiceSourceAsync(again, Arg.Any<CancellationToken>()).Returns(new InvoiceSource(provider, job));
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(EstimateSaveResult.ChangedElsewhere, EstimateSaveResult.Saved);

        var result = await HandleAsync(answer, first.Version);

        Assert.Equal(AnswerEstimateOutcome.Answered, result.Outcome);
        Assert.NotEqual(EstimateStatus.Draft, again.Status);
        _repository.Received(1).AddEvent(Arg.Is<EstimateEvent>(added => added.EstimateId == again.Id));
        _repository.Received(answer == EstimateAnswer.Approve ? 1 : 0).AddInvoice(Arg.Is<Invoice>(added => added.JobId == job.Id));
        Assert.Equal((LaterDetails.CustomerName, LaterDetails.JobTitle), (notifications[^1].CustomerName, notifications[^1].JobTitle));
        if (answer == EstimateAnswer.Approve)
        {
            Assert.Equal(LaterDetails, new DocumentDetails(again.JobTitle!, again.Address, again.CustomerName!, again.CustomerPhone));
        }

        await _repository.Received(2).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Saves_lost_to_the_Provider_on_every_attempt_are_changed_elsewhere_after_the_last_one()
    {
        // A fresh Draft for every load, as the repository reads it after a lost save: one for each attempt and one for the re-read.
        var targets = new List<PublicEstimateTarget>();
        for (var load = 0; load <= AnswerEstimateCommandHandler.MaxSaveAttempts; load++)
        {
            var (provider, estimate, job) = NewEstimateOf(Now.AddDays(1));
            _repository.FindInvoiceSourceAsync(estimate, Arg.Any<CancellationToken>()).Returns(new InvoiceSource(provider, job));
            targets.Add(new PublicEstimateTarget(estimate, LosAngeles, CurrentDetails));
        }

        _repository.FindByTokenAsync(Token, Arg.Any<CancellationToken>()).Returns(targets[0], [.. targets.Skip(1)]);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(EstimateSaveResult.ChangedElsewhere);

        var result = await HandleAsync(EstimateAnswer.Approve, 0);

        Assert.Equal(AnswerEstimateOutcome.ChangedElsewhere, result.Outcome);
        await _repository.Received(AnswerEstimateCommandHandler.MaxSaveAttempts).SaveChangesAsync(Arg.Any<CancellationToken>());
        _repository.Received(AnswerEstimateCommandHandler.MaxSaveAttempts).AddInvoice(Arg.Any<Invoice>());
    }

    // The Estimate was deleted between the lookup and the save: the same 404 as the read of a deleted Estimate.
    [Theory]
    [MemberData(nameof(Answers))]
    public async Task A_lost_save_whose_re_read_finds_nothing_is_link_expired(EstimateAnswer answer)
    {
        var (estimate, _) = Stored();
        _repository.FindByTokenAsync(Token, Arg.Any<CancellationToken>())
            .Returns(new PublicEstimateTarget(estimate, LosAngeles, CurrentDetails), (PublicEstimateTarget?)null);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(EstimateSaveResult.ChangedElsewhere);

        var result = await HandleAsync(answer, estimate.Version);

        Assert.Equal(AnswerEstimateOutcome.LinkExpired, result.Outcome);
    }

    // The same 404 as the read: the Provider moved the Job back to Active (no link time) or the link ran out since the page read.
    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    [InlineData(null)]
    public async Task A_lost_save_whose_re_read_is_a_Draft_without_a_working_link_is_link_expired(int? ticksFromNow)
    {
        var (estimate, _) = Stored();
        var (expired, _) = NewEstimate(ticksFromNow is { } ticks ? Now.AddTicks(ticks) : null);
        _repository.FindByTokenAsync(Token, Arg.Any<CancellationToken>())
            .Returns(new PublicEstimateTarget(estimate, LosAngeles, CurrentDetails), new PublicEstimateTarget(expired, LosAngeles, CurrentDetails));
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(EstimateSaveResult.ChangedElsewhere);

        var result = await HandleAsync(EstimateAnswer.Approve, estimate.Version);

        Assert.Equal(AnswerEstimateOutcome.LinkExpired, result.Outcome);
    }

    [Fact]
    public async Task A_lost_save_whose_re_read_is_Canceled_is_canceled()
    {
        var (estimate, _) = Stored();
        var (canceled, job) = NewEstimate(Now.AddDays(1));
        job.Cancel(new DateOnly(2026, 12, 1), TestDocumentDetails.Any);
        _repository.FindByTokenAsync(Token, Arg.Any<CancellationToken>())
            .Returns(new PublicEstimateTarget(estimate, LosAngeles, CurrentDetails), new PublicEstimateTarget(canceled, LosAngeles, CurrentDetails));
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(EstimateSaveResult.ChangedElsewhere);

        var result = await HandleAsync(EstimateAnswer.Approve, estimate.Version);

        Assert.Equal(AnswerEstimateOutcome.Canceled, result.Outcome);
    }

    private Task<AnswerEstimateResult> HandleAsync(EstimateAnswer answer, int version, string? comment = "Can you do $150?") =>
        _handler.HandleAsync(new AnswerEstimateCommand(Token, answer, version, comment), CancellationToken.None);

    private async Task AssertNotSavedAsync()
    {
        _repository.DidNotReceive().AddEvent(Arg.Any<EstimateEvent>());
        await _repository.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    // A Draft with a link that works for another day, found by the token, of a Provider in Los Angeles.
    private (Estimate Estimate, Job Job) Stored() => StoredUntil(Now.AddDays(1));

    // A Draft with a link time of expiresAt (null: none), found by the token, of a Provider in Los Angeles, with its Provider and
    // Job as the source of the Invoice an approval makes (Story 5.1).
    private (Estimate Estimate, Job Job) StoredUntil(DateTimeOffset? expiresAt)
    {
        var (provider, estimate, job) = NewEstimateOf(expiresAt);
        _repository.FindByTokenAsync(Token, Arg.Any<CancellationToken>()).Returns(new PublicEstimateTarget(estimate, LosAngeles, CurrentDetails));
        _repository.FindInvoiceSourceAsync(estimate, Arg.Any<CancellationToken>()).Returns(new InvoiceSource(provider, job));
        return (estimate, job);
    }

    private static (Estimate Estimate, Job Job) NewEstimate(DateTimeOffset? expiresAt)
    {
        var (_, estimate, job) = NewEstimateOf(expiresAt);
        return (estimate, job);
    }

    private static (Provider Provider, Estimate Estimate, Job Job) NewEstimateOf(DateTimeOffset? expiresAt)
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
        estimate.GenerateLink(created);
        typeof(Estimate).GetProperty(nameof(Estimate.LinkExpiresAt))!.SetValue(estimate, expiresAt);
        return (provider, estimate, job);
    }

    private static PublicEstimateView View() => new(
        "E-0001", "Fix kitchen sink", new DateOnly(2026, 11, 28), new DocumentCompany(null, "Acme", ["5551112222"], null),
        "Test Customer", "12 Main St", "5552345678", [], 90m, null, null, null, 90m, 1, new DateOnly(2026, 12, 5), null, null);

    private sealed class FixedClock(DateTimeOffset utcNow) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => utcNow;
    }
}