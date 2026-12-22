using NSubstitute;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Invoices.GenerateInvoiceLink;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Application.Tests.Invoices.GenerateInvoiceLink;

/// <summary>
/// Generate link of an Invoice (Story 5.3, Design Note 5.3-T1, section 2), as the Estimate's (4.6-T1): not found, not Pending,
/// then the Domain's GenerateLink; one save only when something changed; the clock read once; a lost save is a working link
/// read back (a double tap), not found, or changed elsewhere, with no repeat.
/// </summary>
public sealed partial class GenerateInvoiceLinkCommandHandlerTests
{
    private const string ReadBackLink = "https://app.example.com/i/AAAAAAAAAAAAAAAAAAAAAA";
    private static readonly DateTimeOffset UtcNow = new(2026, 12, 8, 15, 0, 0, TimeSpan.Zero);

    private readonly IInvoiceRepository _repository = Substitute.For<IInvoiceRepository>();
    private readonly IInvoiceReader _reader = Substitute.For<IInvoiceReader>();
    private readonly IRealtimePublisher _realtime = Substitute.For<IRealtimePublisher>();
    private readonly GenerateInvoiceLinkCommandHandler _handler;
    private Invoice? _invoice;
    private InvoiceDetails? _readBack;

    public GenerateInvoiceLinkCommandHandlerTests()
    {
        _invoice = NewPendingInvoice();
        _readBack = Details(InvoiceStatus.Pending, ReadBackLink);
        _repository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(_ => _invoice);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.Saved);
        _reader.GetAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(_ => _readBack);
        _reader.GetAsync(Arg.Any<Guid>(), Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>()).Returns(_ => _readBack);
        _handler = new GenerateInvoiceLinkCommandHandler(_repository, _reader, new FixedTimeProvider(UtcNow), _realtime);
    }

    [Fact]
    public async Task The_first_Generate_sets_the_token_and_now_plus_7_days_saves_once_and_answers_the_Invoice_read_back_at_that_moment()
    {
        var result = await _handler.HandleAsync(new GenerateInvoiceLinkCommand(_invoice!.Id), CancellationToken.None);

        Assert.Equal(GenerateInvoiceLinkStatus.Generated, result.Status);
        Assert.Same(_readBack, result.Invoice);
        Assert.NotNull(_invoice.LinkToken);
        Assert.Equal((UtcNow.AddDays(7), 0), (_invoice.LinkExpiresAt, _invoice.Version));
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
        await _reader.Received(1).GetAsync(_invoice.Id, UtcNow, Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Generate_while_the_link_works_saves_nothing_and_answers_the_same_link()
    {
        _invoice!.GenerateLink(UtcNow.AddDays(-1));
        var link = (_invoice.LinkToken, _invoice.LinkExpiresAt);

        var result = await _handler.HandleAsync(new GenerateInvoiceLinkCommand(_invoice.Id), CancellationToken.None);

        Assert.Equal(GenerateInvoiceLinkStatus.Generated, result.Status);
        Assert.Same(_readBack, result.Invoice);
        Assert.Equal(link, (_invoice.LinkToken, _invoice.LinkExpiresAt));
        await _repository.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
        await _reader.Received(1).GetAsync(_invoice.Id, UtcNow, Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Generate_while_the_link_works_on_an_Invoice_deleted_before_the_read_is_not_found()
    {
        _invoice!.GenerateLink(UtcNow.AddDays(-1));
        _readBack = null;

        var result = await _handler.HandleAsync(new GenerateInvoiceLinkCommand(_invoice.Id), CancellationToken.None);

        Assert.Equal(GenerateInvoiceLinkStatus.NotFound, result.Status);
        await _repository.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    // The clock is read once. Here it moves by one tick at each reading and the link expires between the first and the second,
    // so a second reading would answer Generated with no link.
    [Fact]
    public async Task Generate_while_the_link_works_answers_the_link_even_when_it_expires_before_the_clock_is_read_again()
    {
        var clock = new SteppingTimeProvider(UtcNow, TimeSpan.FromTicks(1));
        var handler = new GenerateInvoiceLinkCommandHandler(_repository, _reader, clock, _realtime);
        _invoice!.GenerateLink(UtcNow.AddDays(-7).AddTicks(1));
        var expiresAt = _invoice.LinkExpiresAt!.Value;
        StubReaderWithLinkWorkingUntil(expiresAt, () => clock.GetUtcNow());

        var result = await handler.HandleAsync(new GenerateInvoiceLinkCommand(_invoice.Id), CancellationToken.None);

        Assert.Equal(GenerateInvoiceLinkStatus.Generated, result.Status);
        Assert.Equal(ReadBackLink, result.Invoice!.Link);
        await _repository.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_missing_or_another_Providers_Invoice_is_not_found_and_saves_nothing()
    {
        _invoice = null;

        var result = await _handler.HandleAsync(new GenerateInvoiceLinkCommand(Guid.NewGuid()), CancellationToken.None);

        Assert.Equal(GenerateInvoiceLinkStatus.NotFound, result.Status);
        await _repository.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Theory]
    [InlineData(InvoiceStatus.Rejected)]
    [InlineData(InvoiceStatus.Paid)]
    [InlineData(InvoiceStatus.Canceled)]
    public async Task An_Invoice_that_is_not_Pending_gives_not_pending_on_id_and_saves_nothing(InvoiceStatus status)
    {
        typeof(Invoice).GetProperty(nameof(Invoice.Status))!.SetValue(_invoice, status);

        var result = await _handler.HandleAsync(new GenerateInvoiceLinkCommand(_invoice!.Id), CancellationToken.None);

        Assert.Equal(GenerateInvoiceLinkStatus.Invalid, result.Status);
        Assert.Equal([new InvoiceError(InvoiceErrorCodes.NotPending, "id")], result.Errors);
        Assert.Null(_invoice.LinkToken);
        await _repository.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_lost_save_whose_Invoice_now_has_a_working_link_answers_that_link()
    {
        // A double tap: the other request saved its token first.
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.ChangedElsewhere);

        var result = await _handler.HandleAsync(new GenerateInvoiceLinkCommand(_invoice!.Id), CancellationToken.None);

        Assert.Equal(GenerateInvoiceLinkStatus.Generated, result.Status);
        Assert.Same(_readBack, result.Invoice);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
        await _reader.Received(1).GetAsync(_invoice.Id, UtcNow, Arg.Any<CancellationToken>());
    }

    [Theory]
    [InlineData(InvoiceStatus.Pending, false)]
    [InlineData(InvoiceStatus.Paid, true)]
    public async Task A_lost_save_whose_Invoice_has_no_working_link_or_is_not_Pending_is_changed_elsewhere_with_no_repeat(InvoiceStatus status, bool hasLink)
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.ChangedElsewhere);
        _readBack = Details(status, hasLink ? ReadBackLink : null);

        var result = await _handler.HandleAsync(new GenerateInvoiceLinkCommand(_invoice!.Id), CancellationToken.None);

        Assert.Equal(GenerateInvoiceLinkStatus.ChangedElsewhere, result.Status);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_lost_save_whose_Invoice_was_deleted_is_not_found()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.ChangedElsewhere);
        _readBack = null;

        var result = await _handler.HandleAsync(new GenerateInvoiceLinkCommand(_invoice!.Id), CancellationToken.None);

        Assert.Equal(GenerateInvoiceLinkStatus.NotFound, result.Status);
    }

    private void StubReaderWithLinkWorkingUntil(DateTimeOffset expiresAt, Func<DateTimeOffset> readClock)
    {
        InvoiceDetails At(DateTimeOffset moment) =>
            Details(InvoiceStatus.Pending, DocumentRules.IsLinkWorking(expiresAt, moment) ? ReadBackLink : null);

        _reader.GetAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(_ => At(readClock()));
        _reader.GetAsync(Arg.Any<Guid>(), Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>())
            .Returns(call => At(call.ArgAt<DateTimeOffset>(1)));
    }

    private static Invoice NewPendingInvoice()
    {
        var provider = Provider.Create(Guid.NewGuid(), UtcNow, "America/Chicago");
        var customer = Customer.Create(provider.Id, UtcNow, "Test Customer", "customer@example.com", ["5552345678"], [], null, null, null);
        var job = Job.Create(
            provider.Id,
            customer.Id,
            UtcNow.AddDays(-1),
            provider.TimeZoneId,
            "12 Main St",
            "Fix kitchen sink",
            [new VisitInput(new DateOnly(2026, 12, 20), new TimeOnly(9, 0), new TimeOnly(10, 0), "Fix the leak")]);
        var estimate = Estimate.Create(
            provider, job, customer, UtcNow, [new EstimateLineItemInput("Labor", 80m, CatalogItemType.Service, TaxStatus.NotTaxable, 1)]);
        estimate.Approve(UtcNow, provider.TimeZoneId);
        return Invoice.CreateFromEstimate(provider, job, estimate, UtcNow);
    }

    private static InvoiceDetails Details(InvoiceStatus status, string? link) => new(
        Guid.NewGuid(),
        Guid.NewGuid(),
        "I-0001",
        status,
        new DateOnly(2026, 12, 8),
        "Read back",
        null,
        null,
        "Fix kitchen sink",
        80m,
        null,
        null,
        null,
        80m,
        0,
        [],
        new DocumentCompany(null, null, [], null),
        link,
        link is null ? null : UtcNow.AddDays(7));

    private sealed class SteppingTimeProvider(DateTimeOffset start, TimeSpan step) : TimeProvider
    {
        private DateTimeOffset _next = start;

        public override DateTimeOffset GetUtcNow()
        {
            var now = _next;
            _next += step;
            return now;
        }
    }
}