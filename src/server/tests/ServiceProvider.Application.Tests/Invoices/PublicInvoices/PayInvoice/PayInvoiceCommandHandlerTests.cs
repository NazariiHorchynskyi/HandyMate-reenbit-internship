using NSubstitute;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Invoices.PublicInvoices;
using ServiceProvider.Application.Invoices.PublicInvoices.PayInvoice;
using ServiceProvider.Application.Jobs;
using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Application.Tests.Invoices.PublicInvoices.PayInvoice;

/// <summary>
/// The Customer's payment from the link (Design Note 5.9-T1, section 2): the order of the checks (token shape, lookup, Canceled,
/// already answered, a Pending one needs a working link, a stale version), one event and one save with the Job completed, a lost
/// save tried again, and a lost save decided by the row as it is now.
/// </summary>
public sealed partial class PayInvoiceCommandHandlerTests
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

    private readonly IPublicInvoiceRepository _repository = Substitute.For<IPublicInvoiceRepository>();
    private readonly IJobRepository _jobs = Substitute.For<IJobRepository>();
    private readonly IPublicInvoiceReader _reader = Substitute.For<IPublicInvoiceReader>();
    private readonly PayInvoiceCommandHandler _handler;

    public PayInvoiceCommandHandlerTests()
    {
        _handler = new PayInvoiceCommandHandler(_repository, _jobs, _reader, new FixedClock(Now));
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.Saved);
        _reader.FindAsync(Token, Arg.Any<CancellationToken>()).Returns(new PublicInvoiceRecord(InvoiceStatus.Paid, null, View()));
    }

    [Theory]
    [InlineData("")]
    [InlineData("short")]
    [InlineData("AbCdEfGhIjKlMnOpQrSt-_X")]
    [InlineData("AbCdEfGhIjKlMnOpQrSt-+")]
    public async Task A_badly_shaped_token_is_link_expired_without_a_lookup(string token)
    {
        var result = await _handler.HandleAsync(new PayInvoiceCommand(token, 0), CancellationToken.None);

        Assert.Equal(PayInvoiceOutcome.LinkExpired, result.Outcome);
        Assert.Empty(_repository.ReceivedCalls());
    }

    [Fact]
    public async Task An_unknown_token_is_link_expired()
    {
        var result = await HandleAsync(0);

        Assert.Equal(PayInvoiceOutcome.LinkExpired, result.Outcome);
        await AssertNotSavedAsync();
    }

    [Fact]
    public async Task A_Canceled_Invoice_is_canceled_whatever_the_version_and_the_link_time()
    {
        var (invoice, job) = StoredUntil(Now.AddDays(1));
        job.Cancel(new DateOnly(2026, 12, 1), TestDocumentDetails.Any);

        var result = await HandleAsync(invoice.Version + 5);

        Assert.Equal(PayInvoiceOutcome.Canceled, result.Outcome);
        await AssertNotSavedAsync();
    }

    [Theory]
    [InlineData(InvoiceStatus.Paid)]
    [InlineData(InvoiceStatus.Rejected)]
    public async Task A_Paid_or_Rejected_Invoice_is_already_answered_with_the_saved_answer_also_with_an_old_version_or_an_expired_link(InvoiceStatus status)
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

        var result = await HandleAsync(oldVersion);

        Assert.Equal(PayInvoiceOutcome.AlreadyAnswered, result.Outcome);
        Assert.Equal(
            status == InvoiceStatus.Paid
                ? new PublicInvoiceAnswer(new DateOnly(2026, 12, 5), PaymentMethod.Online, null, null)
                : new PublicInvoiceAnswer(null, null, new DateOnly(2026, 12, 4), "Too high"),
            result.Answer);
        await AssertNotSavedAsync();
    }

    [Fact]
    public async Task A_stored_comment_is_not_in_the_answer_while_RejectedOn_is_not_set()
    {
        var (invoice, _) = StoredUntil(Now.AddDays(1));
        Set(invoice, nameof(Invoice.Status), InvoiceStatus.Paid);
        Set(invoice, nameof(Invoice.PaidOn), (DateOnly?)new DateOnly(2026, 12, 5));
        Set(invoice, nameof(Invoice.PaymentMethod), (PaymentMethod?)PaymentMethod.Cash);
        Set(invoice, nameof(Invoice.CustomerComment), "Old comment");

        var result = await HandleAsync(invoice.Version);

        Assert.Equal(new PublicInvoiceAnswer(new DateOnly(2026, 12, 5), PaymentMethod.Cash, null, null), result.Answer);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    [InlineData(null)]
    public async Task A_Pending_Invoice_at_or_past_its_expiry_or_without_a_link_time_is_link_expired_before_the_version(int? ticksFromNow)
    {
        var (invoice, _) = StoredUntil(ticksFromNow is { } ticks ? Now.AddTicks(ticks) : null);

        var result = await HandleAsync(invoice.Version + 1);

        Assert.Equal(PayInvoiceOutcome.LinkExpired, result.Outcome);
        Assert.Equal(InvoiceStatus.Pending, invoice.Status);
        await AssertNotSavedAsync();
    }

    [Fact]
    public async Task A_stale_version_is_changed_elsewhere()
    {
        var (invoice, job) = StoredUntil(Now.AddDays(1));

        var older = await HandleAsync(invoice.Version - 1);
        var newer = await HandleAsync(invoice.Version + 1);

        Assert.Equal((PayInvoiceOutcome.ChangedElsewhere, PayInvoiceOutcome.ChangedElsewhere), (older.Outcome, newer.Outcome));
        Assert.Equal((InvoiceStatus.Pending, JobStatus.Active), (invoice.Status, job.Status));
        await AssertNotSavedAsync();
    }

    [Fact]
    public async Task Pay_saves_once_with_one_InvoicePaid_event_on_the_Providers_day_completes_the_Job_and_returns_the_view_read_back()
    {
        var (invoice, job) = StoredUntil(Now.AddDays(1));
        var version = invoice.Version;
        var jobVersion = job.Version;

        var result = await HandleAsync(version);

        Assert.Equal(PayInvoiceOutcome.Paid, result.Outcome);
        Assert.Equal("I-0001", result.View!.Number);
        Assert.Equal((InvoiceStatus.Paid, new DateOnly(2026, 12, 5), version + 1), (invoice.Status, invoice.PaidOn, invoice.Version));
        Assert.Equal(Now, invoice.PaidAt);
        Assert.Equal((JobStatus.Completed, new DateOnly(2026, 12, 5), jobVersion + 1), (job.Status, job.PaidOn, job.Version));
        _repository.Received(1).AddEvent(Arg.Is<InvoiceEvent>(added =>
            added.Type == InvoiceEventType.InvoicePaid && added.InvoiceId == invoice.Id && added.On == new DateOnly(2026, 12, 5)));
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_saved_payment_whose_read_back_finds_nothing_is_already_answered_with_the_payment_just_saved()
    {
        var (invoice, _) = StoredUntil(Now.AddDays(1));
        _reader.FindAsync(Token, Arg.Any<CancellationToken>()).Returns((PublicInvoiceRecord?)null);

        var result = await HandleAsync(invoice.Version);

        Assert.Equal(PayInvoiceOutcome.AlreadyAnswered, result.Outcome);
        Assert.Equal(new PublicInvoiceAnswer(new DateOnly(2026, 12, 5), PaymentMethod.Online, null, null), result.Answer);
    }

    [Fact]
    public async Task A_Job_that_is_not_Active_or_gone_saves_nothing_and_the_row_as_it_is_decides()
    {
        var (invoice, _) = StoredUntil(Now.AddDays(1));
        _jobs.FindToCompleteAsync(invoice.JobId, Arg.Any<CancellationToken>()).Returns((Job?)null);

        var result = await HandleAsync(invoice.Version);

        Assert.Equal(PayInvoiceOutcome.ChangedElsewhere, result.Outcome);
        Assert.Equal(InvoiceStatus.Pending, invoice.Status);
        _repository.Received(1).Forget(); // the tracked Invoice is forgotten before the re-read, so it is read as it is now
        await AssertNotSavedAsync();
    }

    [Fact]
    public async Task A_lost_save_whose_re_read_is_Paid_is_already_answered_with_the_winners_answer()
    {
        var (invoice, _) = StoredUntil(Now.AddDays(1));
        var (winner, _) = NewInvoice(Now.AddDays(1));
        winner.Pay(Now, LosAngeles, TestDocumentDetails.Any);
        _repository.FindByTokenAsync(Token, Arg.Any<CancellationToken>())
            .Returns(new PublicInvoiceTarget(invoice, LosAngeles, CurrentDetails), new PublicInvoiceTarget(winner, LosAngeles, CurrentDetails));
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.ChangedElsewhere);

        var result = await HandleAsync(invoice.Version);

        Assert.Equal(PayInvoiceOutcome.AlreadyAnswered, result.Outcome);
        Assert.Equal(new PublicInvoiceAnswer(new DateOnly(2026, 12, 5), PaymentMethod.Online, null, null), result.Answer);
    }

    // The Job was changed between the load and the save: the next attempt loads again and saves, with one event each time.
    [Fact]
    public async Task A_save_lost_to_the_Job_alone_is_tried_again_and_saved()
    {
        var notifications = RecordNotifications();
        var (first, _) = NewInvoice(Now.AddDays(1));
        var (again, againJob) = NewInvoice(Now.AddDays(1));
        _repository.FindByTokenAsync(Token, Arg.Any<CancellationToken>())
            .Returns(new PublicInvoiceTarget(first, LosAngeles, CurrentDetails), new PublicInvoiceTarget(again, LosAngeles, LaterDetails));
        _jobs.FindToCompleteAsync(first.JobId, Arg.Any<CancellationToken>()).Returns(NewInvoice(Now).Job);
        _jobs.FindToCompleteAsync(again.JobId, Arg.Any<CancellationToken>()).Returns(againJob);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.ChangedElsewhere, InvoiceSaveResult.Saved);

        var result = await HandleAsync(first.Version);

        Assert.Equal(PayInvoiceOutcome.Paid, result.Outcome);
        Assert.Equal(InvoiceStatus.Paid, again.Status);
        _repository.Received(2).AddEvent(Arg.Any<InvoiceEvent>());
        Assert.Equal((LaterDetails.CustomerName, LaterDetails.JobTitle), (notifications[^1].CustomerName, notifications[^1].JobTitle));
        Assert.Equal(LaterDetails, new DocumentDetails(again.JobTitle!, again.Address, again.CustomerName!, again.CustomerPhone));
        await _repository.Received(2).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Saves_lost_on_every_attempt_are_changed_elsewhere_after_the_last_one()
    {
        var targets = new List<PublicInvoiceTarget>();
        for (var load = 0; load <= PayInvoiceCommandHandler.MaxSaveAttempts; load++)
        {
            var (invoice, job) = NewInvoice(Now.AddDays(1));
            _jobs.FindToCompleteAsync(invoice.JobId, Arg.Any<CancellationToken>()).Returns(job);
            targets.Add(new PublicInvoiceTarget(invoice, LosAngeles, CurrentDetails));
        }

        _repository.FindByTokenAsync(Token, Arg.Any<CancellationToken>()).Returns(targets[0], [.. targets.Skip(1)]);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.ChangedElsewhere);

        var result = await HandleAsync(0);

        Assert.Equal(PayInvoiceOutcome.ChangedElsewhere, result.Outcome);
        await _repository.Received(PayInvoiceCommandHandler.MaxSaveAttempts).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_lost_save_whose_re_read_finds_nothing_is_link_expired()
    {
        var (invoice, _) = StoredUntil(Now.AddDays(1));
        _repository.FindByTokenAsync(Token, Arg.Any<CancellationToken>())
            .Returns(new PublicInvoiceTarget(invoice, LosAngeles, CurrentDetails), (PublicInvoiceTarget?)null);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.ChangedElsewhere);

        var result = await HandleAsync(invoice.Version);

        Assert.Equal(PayInvoiceOutcome.LinkExpired, result.Outcome);
    }

    [Fact]
    public async Task A_lost_save_whose_re_read_has_no_working_link_is_link_expired()
    {
        var (invoice, _) = StoredUntil(Now.AddDays(1));
        var (expired, _) = NewInvoice(null);
        _repository.FindByTokenAsync(Token, Arg.Any<CancellationToken>())
            .Returns(new PublicInvoiceTarget(invoice, LosAngeles, CurrentDetails), new PublicInvoiceTarget(expired, LosAngeles, CurrentDetails));
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.ChangedElsewhere);

        var result = await HandleAsync(invoice.Version);

        Assert.Equal(PayInvoiceOutcome.LinkExpired, result.Outcome);
    }

    [Fact]
    public async Task A_lost_save_whose_re_read_is_Canceled_is_canceled()
    {
        var (invoice, _) = StoredUntil(Now.AddDays(1));
        var (canceled, job) = NewInvoice(Now.AddDays(1));
        job.Cancel(new DateOnly(2026, 12, 1), TestDocumentDetails.Any);
        _repository.FindByTokenAsync(Token, Arg.Any<CancellationToken>())
            .Returns(new PublicInvoiceTarget(invoice, LosAngeles, CurrentDetails), new PublicInvoiceTarget(canceled, LosAngeles, CurrentDetails));
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.ChangedElsewhere);

        var result = await HandleAsync(invoice.Version);

        Assert.Equal(PayInvoiceOutcome.Canceled, result.Outcome);
    }

    private Task<PayInvoiceResult> HandleAsync(int version) =>
        _handler.HandleAsync(new PayInvoiceCommand(Token, version), CancellationToken.None);

    private async Task AssertNotSavedAsync()
    {
        _repository.DidNotReceive().AddEvent(Arg.Any<InvoiceEvent>());
        await _repository.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    // A Pending Invoice with a link time of expiresAt (null: none), found by the token, of a Provider in Los Angeles, with its Job.
    private (Invoice Invoice, Job Job) StoredUntil(DateTimeOffset? expiresAt)
    {
        var (invoice, job) = NewInvoice(expiresAt);
        _repository.FindByTokenAsync(Token, Arg.Any<CancellationToken>()).Returns(new PublicInvoiceTarget(invoice, LosAngeles, CurrentDetails));
        _jobs.FindToCompleteAsync(invoice.JobId, Arg.Any<CancellationToken>()).Returns(job);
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
        "Test Customer", "12 Main St", "5552345678", [], 90m, null, null, null, 90m, 1, new DateOnly(2026, 12, 5), PaymentMethod.Online, null, null);

    private sealed class FixedClock(DateTimeOffset utcNow) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => utcNow;
    }
}