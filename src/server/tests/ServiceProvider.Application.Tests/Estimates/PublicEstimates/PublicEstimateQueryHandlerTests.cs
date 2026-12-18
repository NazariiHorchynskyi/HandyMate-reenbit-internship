using NSubstitute;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Estimates.PublicEstimates;
using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Application.Tests.Estimates.PublicEstimates;

public sealed class PublicEstimateQueryHandlerTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 4, 15, 0, 0, TimeSpan.Zero);
    private const string Token = "AbCdEfGhIjKlMnOpQrSt-_";

    private readonly IPublicEstimateReader _reader = Substitute.For<IPublicEstimateReader>();
    private readonly PublicEstimateQueryHandler _handler;

    public PublicEstimateQueryHandlerTests() =>
        _handler = new PublicEstimateQueryHandler(_reader, new FixedClock(Now));

    private static PublicEstimateView View(int version = 3) => new(
        "E-0001", "Fix kitchen sink", new DateOnly(2026, 12, 1), new DocumentCompany(null, "Acme", ["5551112222"], null),
        "Linda", "12 Main St", "5552345678", [], 90m, null, null, null, 90m, version, null, null, null);

    private void Stored(EstimateStatus status, DateTimeOffset? expiresAt)
    {
        _reader.FindAsync(Token, Arg.Any<CancellationToken>()).Returns(new PublicEstimateRecord(status, expiresAt, View()));
        _reader.FindStateAsync(Token, Arg.Any<CancellationToken>()).Returns(new PublicEstimateState(status, expiresAt, 3, Guid.Empty));
    }

    [Theory]
    [InlineData("")]
    [InlineData("short")]
    [InlineData("AbCdEfGhIjKlMnOpQrSt-_X")]
    [InlineData("AbCdEfGhIjKlMnOpQrSt-+")]
    [InlineData("AbCdEfGhIjKlMnOpQrSt-\n")]
    public async Task A_badly_shaped_token_is_link_expired_without_a_database_call(string token)
    {
        var document = await _handler.GetDocumentAsync(new PublicEstimateQuery(token), CancellationToken.None);
        var version = await _handler.GetVersionAsync(new PublicEstimateQuery(token), CancellationToken.None);

        Assert.Equal(PublicEstimateOutcome.LinkExpired, document.Outcome);
        Assert.Equal(PublicEstimateOutcome.LinkExpired, version.Outcome);
        Assert.Empty(_reader.ReceivedCalls());
    }

    [Fact]
    public async Task An_unknown_token_is_link_expired()
    {
        var document = await _handler.GetDocumentAsync(new PublicEstimateQuery(Token), CancellationToken.None);
        var version = await _handler.GetVersionAsync(new PublicEstimateQuery(Token), CancellationToken.None);

        Assert.Equal((PublicEstimateOutcome.LinkExpired, PublicEstimateOutcome.LinkExpired), (document.Outcome, version.Outcome));
        Assert.Null(document.Value);
    }

    [Fact]
    public async Task A_working_Draft_returns_the_view_and_the_version()
    {
        Stored(EstimateStatus.Draft, Now.AddTicks(1));

        var document = await _handler.GetDocumentAsync(new PublicEstimateQuery(Token), CancellationToken.None);
        var version = await _handler.GetVersionAsync(new PublicEstimateQuery(Token), CancellationToken.None);

        Assert.Equal(PublicEstimateOutcome.Found, document.Outcome);
        Assert.Equal("E-0001", document.Value!.Number);
        Assert.Equal(3, version.Value!.Version);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    [InlineData(null)]
    public async Task A_Draft_at_or_past_its_expiry_or_without_one_is_link_expired(int? ticksFromNow)
    {
        Stored(EstimateStatus.Draft, ticksFromNow is { } ticks ? Now.AddTicks(ticks) : null);

        var document = await _handler.GetDocumentAsync(new PublicEstimateQuery(Token), CancellationToken.None);
        var version = await _handler.GetVersionAsync(new PublicEstimateQuery(Token), CancellationToken.None);

        Assert.Equal((PublicEstimateOutcome.LinkExpired, PublicEstimateOutcome.LinkExpired), (document.Outcome, version.Outcome));
    }

    [Theory]
    [InlineData(null)]
    [InlineData(-100)]
    public async Task A_Canceled_Estimate_is_canceled_whatever_the_expiry(int? daysFromNow)
    {
        Stored(EstimateStatus.Canceled, daysFromNow is { } days ? Now.AddDays(days) : null);

        var document = await _handler.GetDocumentAsync(new PublicEstimateQuery(Token), CancellationToken.None);
        var version = await _handler.GetVersionAsync(new PublicEstimateQuery(Token), CancellationToken.None);

        Assert.Equal((PublicEstimateOutcome.Canceled, PublicEstimateOutcome.Canceled), (document.Outcome, version.Outcome));
        Assert.Null(document.Value);
        Assert.Null(version.Value);
    }

    [Theory]
    [InlineData(EstimateStatus.Approved)]
    [InlineData(EstimateStatus.NotApproved)]
    public async Task An_answered_Estimate_is_shown_whatever_the_expiry(EstimateStatus status)
    {
        Stored(status, Now.AddDays(-100));

        var document = await _handler.GetDocumentAsync(new PublicEstimateQuery(Token), CancellationToken.None);
        var version = await _handler.GetVersionAsync(new PublicEstimateQuery(Token), CancellationToken.None);

        Assert.Equal((PublicEstimateOutcome.Found, PublicEstimateOutcome.Found), (document.Outcome, version.Outcome));
    }

    private sealed class FixedClock(DateTimeOffset utcNow) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => utcNow;
    }
}