using NSubstitute;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Invoices.PublicInvoices;
using ServiceProvider.Application.Invoices.PublicInvoices.PayInvoice;
using ServiceProvider.Application.Invoices.PublicInvoices.RejectInvoice;
using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Application.Tests.Invoices.PublicInvoices.RejectInvoice;

/// <summary>
/// The Customer's rejection from the link (Design Note 5.10/5.11-T1, section 2): the order of the checks (token shape, lookup,
/// Canceled, already answered, a Pending one needs a working link, a stale version, and last the comment), one event and one save
/// with no Job change, a lost save tried again, and a lost save decided by the row as it is now.
/// </summary>
public sealed partial class RejectInvoiceCommandHandlerTests
{
    private const string Token = "AbCdEfGhIjKlMnOpQrSt-_";
    private const string LosAngeles = "America/Los_Angeles";

    /// <summary>The Job title the token lookup joins in, copied onto the notification (Story 6.7).</summary>
    private const string JobTitle = "Fix kitchen sink";

    // What the Job and its Customer say now, which the answer keeps and its notification copies.
    private static readonly DocumentDetails CurrentDetails = new(JobTitle, "9 New Rd", "Renamed Customer", "5550001111");

    // What they say at the second load, after an edit in between: a retried answer uses these, never the first load's.
    private static readonly DocumentDetails LaterDetails = new("Fix bathroom sink", "7 Later St", "Later Customer", "5552223333");
    private const string Comment = " Too  high \n";

    // 07:30 UTC on Dec 6 is 11:30 PM on Dec 5 in Los Angeles.
    private static readonly DateTimeOffset Now = new(2026, 12, 6, 7, 30, 0, TimeSpan.Zero);

    private readonly IPublicInvoiceRepository _repository = Substitute.For<IPublicInvoiceRepository>();
    private readonly IPublicInvoiceReader _reader = Substitute.For<IPublicInvoiceReader>();
    private readonly RejectInvoiceCommandHandler _handler;

    public RejectInvoiceCommandHandlerTests()
    {
        _handler = new RejectInvoiceCommandHandler(_repository, _reader, new FixedClock(Now));
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.Saved);
        _reader.FindAsync(Token, Arg.Any<CancellationToken>()).Returns(new PublicInvoiceRecord(InvoiceStatus.Rejected, null, View()));
    }

    [Theory]
    [InlineData("")]
    [InlineData("short")]
    [InlineData("AbCdEfGhIjKlMnOpQrSt-_X")]
    [InlineData("AbCdEfGhIjKlMnOpQrSt-+")]
    public async Task A_badly_shaped_token_is_link_expired_without_a_lookup(string token)
    {
        var result = await _handler.HandleAsync(new RejectInvoiceCommand(token, 0, Comment), CancellationToken.None);

        Assert.Equal(RejectInvoiceOutcome.LinkExpired, result.Outcome);
        Assert.Empty(_repository.ReceivedCalls());
    }

    [Fact]
    public async Task An_unknown_token_is_link_expired_even_with_a_blank_comment()
    {
        var result = await HandleAsync(0, "  ");

        Assert.Equal(RejectInvoiceOutcome.LinkExpired, result.Outcome);
        await AssertNotSavedAsync();
    }

    [Fact]
    public async Task A_Canceled_Invoice_is_canceled_whatever_the_version_the_link_time_and_the_comment()
    {
        var (invoice, _) = StoredUntil(Now.AddDays(1));
        invoice.Cancel(TestDocumentDetails.Any);

        var result = await HandleAsync(invoice.Version + 5, null);

        Assert.Equal(RejectInvoiceOutcome.Canceled, result.Outcome);
        await AssertNotSavedAsync();
    }

    [Theory]
    [InlineData(InvoiceStatus.Paid)]
    [InlineData(InvoiceStatus.Rejected)]
    public async Task A_Paid_or_Rejected_Invoice_is_already_answered_with_the_saved_answer_whatever_the_version_the_link_time_and_the_comment(InvoiceStatus status)
    {
        var (invoice, _) = StoredUntil(Now.AddDays(-30));
        var oldVersion = invoice.Version;
        if (status == InvoiceStatus.Paid)
        {
            invoice.Pay(Now, LosAngeles, TestDocumentDetails.Any);
        }
        else
        {
            Set(invoice, nameof(Invoice.Status), InvoiceStatus.Rejected);
            Set(invoice, nameof(Invoice.RejectedOn), (DateOnly?)new DateOnly(2026, 12, 4));
            Set(invoice, nameof(Invoice.CustomerComment), "Too high");
        }

        var result = await HandleAsync(oldVersion, "   ");

        Assert.Equal(RejectInvoiceOutcome.AlreadyAnswered, result.Outcome);
        Assert.Equal(
            status == InvoiceStatus.Paid
                ? new PublicInvoiceAnswer(new DateOnly(2026, 12, 5), PaymentMethod.Online, null, null)
                : new PublicInvoiceAnswer(null, null, new DateOnly(2026, 12, 4), "Too high"),
            result.Answer);
        await AssertNotSavedAsync();
    }

    [Fact]
    public async Task A_stored_comment_is_not_in_the_answer_of_a_Paid_Invoice_while_RejectedOn_is_not_set()
    {
        // Reject, Revise and Pay leave a Paid Invoice with the old comment (Revise keeps it) and no RejectedOn.
        var (invoice, _) = StoredUntil(Now.AddDays(1));
        invoice.Pay(Now, LosAngeles, TestDocumentDetails.Any);
        Set(invoice, nameof(Invoice.CustomerComment), "Old comment");

        var result = await HandleAsync(invoice.Version, Comment);

        Assert.Equal(RejectInvoiceOutcome.AlreadyAnswered, result.Outcome);
        Assert.Equal(new PublicInvoiceAnswer(new DateOnly(2026, 12, 5), PaymentMethod.Online, null, null), result.Answer);
        await AssertNotSavedAsync();
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    [InlineData(null)]
    public async Task A_Pending_Invoice_at_or_past_its_expiry_or_without_a_link_time_is_link_expired_before_the_version_and_the_comment(int? ticksFromNow)
    {
        var (invoice, _) = StoredUntil(ticksFromNow is { } ticks ? Now.AddTicks(ticks) : null);

        var result = await HandleAsync(invoice.Version + 1, null);

        Assert.Equal(RejectInvoiceOutcome.LinkExpired, result.Outcome);
        Assert.Equal(InvoiceStatus.Pending, invoice.Status);
        await AssertNotSavedAsync();
    }

    [Fact]
    public async Task A_stale_version_is_changed_elsewhere_before_the_comment()
    {
        var (invoice, _) = StoredUntil(Now.AddDays(1));

        var older = await HandleAsync(invoice.Version - 1, Comment);
        var newer = await HandleAsync(invoice.Version + 1, null);

        Assert.Equal((RejectInvoiceOutcome.ChangedElsewhere, RejectInvoiceOutcome.ChangedElsewhere), (older.Outcome, newer.Outcome));
        Assert.Equal(InvoiceStatus.Pending, invoice.Status);
        await AssertNotSavedAsync();
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData(" \r\n ")]
    public async Task A_missing_or_blank_comment_is_comment_required_on_comment_and_saves_nothing(string? comment)
    {
        var (invoice, _) = StoredUntil(Now.AddDays(1));

        var result = await HandleAsync(invoice.Version, comment);

        Assert.Equal(RejectInvoiceOutcome.Invalid, result.Outcome);
        Assert.Equal([new InvoiceError(InvoiceErrorCodes.CommentRequired, "comment")], result.Errors);
        Assert.Equal(InvoiceStatus.Pending, invoice.Status);
        await AssertNotSavedAsync();
    }

    [Fact]
    public async Task A_comment_over_1000_characters_after_trimming_is_comment_too_long_on_comment_and_saves_nothing()
    {
        var (invoice, _) = StoredUntil(Now.AddDays(1));

        var result = await HandleAsync(invoice.Version, new string('x', DocumentRules.CommentMaxLength + 1));

        Assert.Equal(RejectInvoiceOutcome.Invalid, result.Outcome);
        Assert.Equal([new InvoiceError(InvoiceErrorCodes.CommentTooLong, "comment")], result.Errors);
        await AssertNotSavedAsync();
    }

    [Fact]
    public async Task A_comment_of_exactly_1000_characters_with_spaces_around_it_is_saved()
    {
        var (invoice, _) = StoredUntil(Now.AddDays(1));
        var comment = new string('x', DocumentRules.CommentMaxLength);

        var result = await HandleAsync(invoice.Version, $"  {comment}  ");

        Assert.Equal(RejectInvoiceOutcome.Rejected, result.Outcome);
        Assert.Equal(comment, invoice.CustomerComment);
    }

    [Fact]
    public async Task Reject_saves_once_with_one_InvoiceRejected_event_the_trimmed_comment_and_the_Providers_day_and_returns_the_view_read_back()
    {
        var (invoice, _) = StoredUntil(Now.AddDays(1));
        var version = invoice.Version;

        var result = await HandleAsync(version, Comment);

        Assert.Equal(RejectInvoiceOutcome.Rejected, result.Outcome);
        Assert.Equal("I-0001", result.View!.Number);
        Assert.Equal(
            (InvoiceStatus.Rejected, (DateOnly?)new DateOnly(2026, 12, 5), "Too  high", version + 1),
            (invoice.Status, invoice.RejectedOn, invoice.CustomerComment, invoice.Version));
        _repository.Received(1).AddEvent(Arg.Is<InvoiceEvent>(added =>
            added.Type == InvoiceEventType.InvoiceRejected
            && added.InvoiceId == invoice.Id
            && added.On == new DateOnly(2026, 12, 5)
            && added.Comment == "Too  high"));
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_comment_with_markup_is_stored_as_text()
    {
        var (invoice, _) = StoredUntil(Now.AddDays(1));

        await HandleAsync(invoice.Version, "<b>Too</b> high");

        Assert.Equal("<b>Too</b> high", invoice.CustomerComment);
    }

    [Fact]
    public async Task A_saved_rejection_whose_read_back_finds_nothing_is_already_answered_with_the_rejection_just_saved()
    {
        var (invoice, _) = StoredUntil(Now.AddDays(1));
        _reader.FindAsync(Token, Arg.Any<CancellationToken>()).Returns((PublicInvoiceRecord?)null);

        var result = await HandleAsync(invoice.Version, Comment);

        Assert.Equal(RejectInvoiceOutcome.AlreadyAnswered, result.Outcome);
        Assert.Equal(new PublicInvoiceAnswer(null, null, new DateOnly(2026, 12, 5), "Too  high"), result.Answer);
    }

    [Fact]
    public async Task A_lost_save_whose_re_read_is_Rejected_is_already_answered_with_the_winners_answer()
    {
        var (invoice, _) = StoredUntil(Now.AddDays(1));
        var (winner, _) = NewInvoice(Now.AddDays(1));
        winner.Reject("Other comment", Now, LosAngeles);
        _repository.FindByTokenAsync(Token, Arg.Any<CancellationToken>())
            .Returns(new PublicInvoiceTarget(invoice, LosAngeles, CurrentDetails), new PublicInvoiceTarget(winner, LosAngeles, CurrentDetails));
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.ChangedElsewhere);

        var result = await HandleAsync(invoice.Version, Comment);

        Assert.Equal(RejectInvoiceOutcome.AlreadyAnswered, result.Outcome);
        Assert.Equal(new PublicInvoiceAnswer(null, null, new DateOnly(2026, 12, 5), "Other comment"), result.Answer);
    }

    [Fact]
    public async Task A_lost_save_is_tried_again_with_a_fresh_load_and_saved_with_one_event_each_time()
    {
        var notifications = RecordNotifications();
        var (first, _) = NewInvoice(Now.AddDays(1));
        var (again, _) = NewInvoice(Now.AddDays(1));
        _repository.FindByTokenAsync(Token, Arg.Any<CancellationToken>())
            .Returns(new PublicInvoiceTarget(first, LosAngeles, CurrentDetails), new PublicInvoiceTarget(again, LosAngeles, LaterDetails));
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.ChangedElsewhere, InvoiceSaveResult.Saved);

        var result = await HandleAsync(first.Version, Comment);

        Assert.Equal(RejectInvoiceOutcome.Rejected, result.Outcome);
        Assert.Equal(InvoiceStatus.Rejected, again.Status);
        _repository.Received(2).AddEvent(Arg.Any<InvoiceEvent>());
        Assert.Equal((LaterDetails.CustomerName, LaterDetails.JobTitle), (notifications[^1].CustomerName, notifications[^1].JobTitle));
        await _repository.Received(2).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Saves_lost_on_every_attempt_are_changed_elsewhere_after_the_last_one()
    {
        var targets = new List<PublicInvoiceTarget>();
        for (var load = 0; load <= RejectInvoiceCommandHandler.MaxSaveAttempts; load++)
        {
            var (invoice, _) = NewInvoice(Now.AddDays(1));
            targets.Add(new PublicInvoiceTarget(invoice, LosAngeles, CurrentDetails));
        }

        _repository.FindByTokenAsync(Token, Arg.Any<CancellationToken>()).Returns(targets[0], [.. targets.Skip(1)]);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.ChangedElsewhere);

        var result = await HandleAsync(0, Comment);

        Assert.Equal(RejectInvoiceOutcome.ChangedElsewhere, result.Outcome);
        await _repository.Received(RejectInvoiceCommandHandler.MaxSaveAttempts).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_lost_save_whose_re_read_finds_nothing_or_has_no_working_link_is_link_expired()
    {
        var (invoice, _) = StoredUntil(Now.AddDays(1));
        var (second, _) = NewInvoice(Now.AddDays(1));
        var (expired, _) = NewInvoice(null);
        _repository.FindByTokenAsync(Token, Arg.Any<CancellationToken>())
            .Returns(
                new PublicInvoiceTarget(invoice, LosAngeles, CurrentDetails),
                (PublicInvoiceTarget?)null,
                new PublicInvoiceTarget(second, LosAngeles, CurrentDetails),
                new PublicInvoiceTarget(expired, LosAngeles, CurrentDetails));
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.ChangedElsewhere);

        // Read before the first call: a rejected attempt changes the Invoice in memory, as a lost save never reaches the row.
        var version = invoice.Version;

        var gone = await HandleAsync(version, Comment);
        var noLink = await HandleAsync(version, Comment);

        Assert.Equal((RejectInvoiceOutcome.LinkExpired, RejectInvoiceOutcome.LinkExpired), (gone.Outcome, noLink.Outcome));
    }

    [Fact]
    public async Task A_lost_save_whose_re_read_is_Canceled_is_canceled()
    {
        var (invoice, _) = StoredUntil(Now.AddDays(1));
        var (canceled, _) = NewInvoice(Now.AddDays(1));
        canceled.Cancel(TestDocumentDetails.Any);
        _repository.FindByTokenAsync(Token, Arg.Any<CancellationToken>())
            .Returns(new PublicInvoiceTarget(invoice, LosAngeles, CurrentDetails), new PublicInvoiceTarget(canceled, LosAngeles, CurrentDetails));
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.ChangedElsewhere);

        var result = await HandleAsync(invoice.Version, Comment);

        Assert.Equal(RejectInvoiceOutcome.Canceled, result.Outcome);
    }

    private Task<RejectInvoiceResult> HandleAsync(int version, string? comment) =>
        _handler.HandleAsync(new RejectInvoiceCommand(Token, version, comment), CancellationToken.None);

    private async Task AssertNotSavedAsync()
    {
        _repository.DidNotReceive().AddEvent(Arg.Any<InvoiceEvent>());
        await _repository.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    // A Pending Invoice with a link time of expiresAt (null: none), found by the token, of a Provider in Los Angeles.
    private (Invoice Invoice, Job Job) StoredUntil(DateTimeOffset? expiresAt)
    {
        var (invoice, job) = NewInvoice(expiresAt);
        _repository.FindByTokenAsync(Token, Arg.Any<CancellationToken>()).Returns(new PublicInvoiceTarget(invoice, LosAngeles, CurrentDetails));
        return (invoice, job);
    }

    private static (Invoice Invoice, Job Job) NewInvoice(DateTimeOffset? expiresAt)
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
        var invoice = Invoice.Create(provider, job, customer, created, [new EstimateLineItemInput("Valve", 45m, CatalogItemType.Material, TaxStatus.NotTaxable, 2)]);
        invoice.GenerateLink(created);
        Set(invoice, nameof(Invoice.LinkExpiresAt), expiresAt);
        return (invoice, job);
    }

    private static void Set<T>(Invoice invoice, string property, T value) => typeof(Invoice).GetProperty(property)!.SetValue(invoice, value);

    private static PublicInvoiceView View() => new(
        "I-0001", "Fix kitchen sink", new DateOnly(2026, 11, 28), new DocumentCompany(null, "Acme", ["5551112222"], null),
        "Test Customer", "12 Main St", "5552345678", [], 90m, null, null, null, 90m, 1, null, null, new DateOnly(2026, 12, 5), "Too  high");

    private sealed class FixedClock(DateTimeOffset utcNow) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => utcNow;
    }
}