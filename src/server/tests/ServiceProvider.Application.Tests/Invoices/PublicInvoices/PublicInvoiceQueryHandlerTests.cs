using NSubstitute;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Invoices.PublicInvoices;
using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Application.Tests.Invoices.PublicInvoices;

public sealed class PublicInvoiceQueryHandlerTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 11, 15, 0, 0, TimeSpan.Zero);
    private const string Token = "AbCdEfGhIjKlMnOpQrSt-_";

    private readonly IPublicInvoiceReader _reader = Substitute.For<IPublicInvoiceReader>();
    private readonly PublicInvoiceQueryHandler _handler;

    public PublicInvoiceQueryHandlerTests() =>
        _handler = new PublicInvoiceQueryHandler(_reader, new FixedClock(Now));

    private static PublicInvoiceView View(int version = 3) => new(
        "I-0001", "Fix kitchen sink", new DateOnly(2026, 12, 1), new DocumentCompany(null, "Acme", ["5551112222"], null),
        "Test Customer", "12 Main St", "5552345678", [], 90m, null, null, null, 90m, version, null, null, null);

    private void Stored(InvoiceStatus status, DateTimeOffset? expiresAt)
    {
        _reader.FindAsync(Token, Arg.Any<CancellationToken>()).Returns(new PublicInvoiceRecord(status, expiresAt, View()));
        _reader.FindStateAsync(Token, Arg.Any<CancellationToken>()).Returns(new PublicInvoiceState(status, expiresAt, 3, Guid.Empty));
    }

    [Theory]
    [InlineData("")]
    [InlineData("short")]
    [InlineData("AbCdEfGhIjKlMnOpQrSt-_X")]
    [InlineData("AbCdEfGhIjKlMnOpQrSt-+")]
    [InlineData("AbCdEfGhIjKlMnOpQrSt-\n")]
    public async Task A_badly_shaped_token_is_link_expired_without_a_database_call(string token)
    {
        var document = await _handler.GetDocumentAsync(new PublicInvoiceQuery(token), CancellationToken.None);
        var version = await _handler.GetVersionAsync(new PublicInvoiceQuery(token), CancellationToken.None);

        Assert.Equal(PublicInvoiceOutcome.LinkExpired, document.Outcome);
        Assert.Equal(PublicInvoiceOutcome.LinkExpired, version.Outcome);
        Assert.Empty(_reader.ReceivedCalls());
    }

    [Fact]
    public async Task An_unknown_or_deleted_token_is_link_expired()
    {
        var document = await _handler.GetDocumentAsync(new PublicInvoiceQuery(Token), CancellationToken.None);
        var version = await _handler.GetVersionAsync(new PublicInvoiceQuery(Token), CancellationToken.None);

        Assert.Equal((PublicInvoiceOutcome.LinkExpired, PublicInvoiceOutcome.LinkExpired), (document.Outcome, version.Outcome));
        Assert.Null(document.Value);
    }

    [Fact]
    public async Task A_Pending_Invoice_with_a_working_link_returns_the_view_and_the_same_version()
    {
        Stored(InvoiceStatus.Pending, Now.AddTicks(1));

        var document = await _handler.GetDocumentAsync(new PublicInvoiceQuery(Token), CancellationToken.None);
        var version = await _handler.GetVersionAsync(new PublicInvoiceQuery(Token), CancellationToken.None);

        Assert.Equal(PublicInvoiceOutcome.Found, document.Outcome);
        Assert.Equal("I-0001", document.Value!.Number);
        Assert.Equal(document.Value.Version, version.Value!.Version);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    [InlineData(null)]
    public async Task A_Pending_Invoice_at_or_past_its_expiry_or_without_a_link_time_is_link_expired(int? ticksFromNow)
    {
        Stored(InvoiceStatus.Pending, ticksFromNow is { } ticks ? Now.AddTicks(ticks) : null);

        var document = await _handler.GetDocumentAsync(new PublicInvoiceQuery(Token), CancellationToken.None);
        var version = await _handler.GetVersionAsync(new PublicInvoiceQuery(Token), CancellationToken.None);

        Assert.Equal((PublicInvoiceOutcome.LinkExpired, PublicInvoiceOutcome.LinkExpired), (document.Outcome, version.Outcome));
        Assert.Null(document.Value);
        Assert.Null(version.Value);
    }

    [Theory]
    [InlineData(null)]
    [InlineData(-100)]
    [InlineData(100)]
    public async Task A_Canceled_Invoice_is_canceled_whatever_the_link_time_and_holds_no_data(int? daysFromNow)
    {
        Stored(InvoiceStatus.Canceled, daysFromNow is { } days ? Now.AddDays(days) : null);

        var document = await _handler.GetDocumentAsync(new PublicInvoiceQuery(Token), CancellationToken.None);
        var version = await _handler.GetVersionAsync(new PublicInvoiceQuery(Token), CancellationToken.None);

        Assert.Equal((PublicInvoiceOutcome.Canceled, PublicInvoiceOutcome.Canceled), (document.Outcome, version.Outcome));
        Assert.Null(document.Value);
        Assert.Null(version.Value);
    }

    [Theory]
    [InlineData(InvoiceStatus.Paid, null)]
    [InlineData(InvoiceStatus.Paid, -100)]
    [InlineData(InvoiceStatus.Rejected, null)]
    [InlineData(InvoiceStatus.Rejected, -100)]
    public async Task A_Paid_or_Rejected_Invoice_is_shown_whatever_the_link_time(InvoiceStatus status, int? daysFromNow)
    {
        Stored(status, daysFromNow is { } days ? Now.AddDays(days) : null);

        var document = await _handler.GetDocumentAsync(new PublicInvoiceQuery(Token), CancellationToken.None);
        var version = await _handler.GetVersionAsync(new PublicInvoiceQuery(Token), CancellationToken.None);

        Assert.Equal((PublicInvoiceOutcome.Found, PublicInvoiceOutcome.Found), (document.Outcome, version.Outcome));
    }

    private sealed class FixedClock(DateTimeOffset utcNow) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => utcNow;
    }
}