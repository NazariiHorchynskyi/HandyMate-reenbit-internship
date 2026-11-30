using NSubstitute;

using ServiceProvider.Application.Home.GetHome;
using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Providers.GetProvider;

namespace ServiceProvider.Application.Tests.Home.GetHome;

/// <summary>
/// Reading Home (Story 3.8, Design Note 3.8-T1): the handler turns the clock and the Provider's time zone into the
/// local now and returns the reader's data.
/// </summary>
public sealed class GetHomeQueryHandlerTests
{
    // 07:30 UTC on Nov 30 is still 11:30 PM on Nov 29 in Los Angeles.
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 30, 7, 30, 0, TimeSpan.Zero);
    private static readonly Guid ProviderId = Guid.NewGuid();

    private readonly IHomeReader _reader = Substitute.For<IHomeReader>();
    private readonly IProviderReader _providerReader = Substitute.For<IProviderReader>();
    private readonly ICurrentProvider _currentProvider = Substitute.For<ICurrentProvider>();
    private readonly GetHomeQueryHandler _handler;

    public GetHomeQueryHandlerTests()
    {
        _currentProvider.ProviderId.Returns(ProviderId);
        _providerReader.FindTimeZoneAsync(ProviderId, Arg.Any<CancellationToken>()).Returns("America/Los_Angeles");
        _handler = new GetHomeQueryHandler(_reader, _providerReader, _currentProvider, new FixedTimeProvider(UtcNow));
    }

    [Fact]
    public async Task The_reader_gets_the_local_now_in_the_Providers_time_zone_not_UTC()
    {
        _reader.GetAsync(Arg.Any<DateTime>(), Arg.Any<CancellationToken>())
            .Returns(new HomeData(new DateOnly(2026, 11, 29), null, false, []));

        await _handler.HandleAsync(new GetHomeQuery(), CancellationToken.None);

        await _reader.Received(1).GetAsync(new DateTime(2026, 11, 29, 23, 30, 0), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Returns_the_readers_data_unchanged()
    {
        var data = new HomeData(
            new DateOnly(2026, 11, 29),
            "Green Lawn Care",
            true,
            [
                new HomeVisit(
                    Guid.NewGuid(),
                    Guid.NewGuid(),
                    new DateOnly(2026, 11, 29),
                    new TimeOnly(22, 0),
                    new TimeOnly(1, 0),
                    "Inspect the leak",
                    "Anna Rivers",
                    null,
                    "Fix kitchen sink"),
            ]);
        _reader.GetAsync(Arg.Any<DateTime>(), Arg.Any<CancellationToken>()).Returns(data);

        var home = await _handler.HandleAsync(new GetHomeQuery(), CancellationToken.None);

        Assert.Same(data, home);
    }

    [Fact]
    public async Task Nobody_signed_in_is_a_bug_and_reads_nothing()
    {
        _currentProvider.ProviderId.Returns((Guid?)null);

        await Assert.ThrowsAsync<InvalidOperationException>(() => _handler.HandleAsync(new GetHomeQuery(), CancellationToken.None));
        await _reader.DidNotReceiveWithAnyArgs().GetAsync(default, default);
    }

    [Fact]
    public async Task A_missing_Provider_is_a_bug_and_reads_nothing()
    {
        _providerReader.FindTimeZoneAsync(ProviderId, Arg.Any<CancellationToken>()).Returns((string?)null);

        await Assert.ThrowsAsync<InvalidOperationException>(() => _handler.HandleAsync(new GetHomeQuery(), CancellationToken.None));
        await _reader.DidNotReceiveWithAnyArgs().GetAsync(default, default);
    }

    [Fact]
    public void A_Visit_ToString_shows_the_Visit_id_only()
    {
        var id = Guid.NewGuid();
        var visit = new HomeVisit(
            id,
            Guid.NewGuid(),
            new DateOnly(2026, 11, 30),
            new TimeOnly(8, 0),
            new TimeOnly(9, 0),
            "Inspect the leak",
            "Zorvan Pellicott",
            "12 Main St",
            "Fix kitchen sink");

        Assert.Equal($"HomeVisit {{ VisitId = {id} }}", visit.ToString());
    }

    [Fact]
    public void HomeData_ToString_shows_today_and_the_counts_only()
    {
        var data = new HomeData(new DateOnly(2026, 11, 30), "Sample Business", true, []);

        Assert.Equal("HomeData { Today = 2026-11-30, HasJobs = True, Visits = 0 }", data.ToString());
    }
}