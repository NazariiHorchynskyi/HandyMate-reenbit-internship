using NSubstitute;

using ServiceProvider.Application.Jobs.ListVisitsOnDate;

namespace ServiceProvider.Application.Tests.Jobs.ListVisitsOnDate;

/// <summary>
/// <see cref="ListVisitsOnDateQueryHandler"/> (Design Note 3.3-T4, decision C2): the reader is asked for the day before to
/// the next day, and the range is clamped at the ends of <see cref="DateOnly"/>.
/// </summary>
public sealed class ListVisitsOnDateQueryHandlerTests
{
    private readonly IVisitListReader _reader = Substitute.For<IVisitListReader>();

    [Fact]
    public async Task Asks_the_reader_for_the_day_before_to_the_next_day_and_returns_its_Visits()
    {
        var visits = new[]
        {
            new DayVisit(Guid.NewGuid(), Guid.NewGuid(), new DateOnly(2026, 11, 26), new TimeOnly(22, 0), new TimeOnly(1, 0)),
            new DayVisit(Guid.NewGuid(), Guid.NewGuid(), new DateOnly(2026, 11, 27), new TimeOnly(10, 0), new TimeOnly(12, 0)),
        };
        _reader.ListAsync(new DateOnly(2026, 11, 26), new DateOnly(2026, 11, 28), Arg.Any<CancellationToken>()).Returns(visits);
        var handler = new ListVisitsOnDateQueryHandler(_reader);

        var result = await handler.HandleAsync(new ListVisitsOnDateQuery(new DateOnly(2026, 11, 27)), CancellationToken.None);

        Assert.Same(visits, result);
        await _reader.Received(1).ListAsync(new DateOnly(2026, 11, 26), new DateOnly(2026, 11, 28), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Crosses_month_and_year_ends()
    {
        var handler = new ListVisitsOnDateQueryHandler(_reader);

        await handler.HandleAsync(new ListVisitsOnDateQuery(new DateOnly(2026, 12, 31)), CancellationToken.None);
        await handler.HandleAsync(new ListVisitsOnDateQuery(new DateOnly(2027, 1, 1)), CancellationToken.None);

        await _reader.Received(1).ListAsync(new DateOnly(2026, 12, 30), new DateOnly(2027, 1, 1), Arg.Any<CancellationToken>());
        await _reader.Received(1).ListAsync(new DateOnly(2026, 12, 31), new DateOnly(2027, 1, 2), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Clamps_the_range_at_the_first_and_the_last_day()
    {
        var handler = new ListVisitsOnDateQueryHandler(_reader);

        await handler.HandleAsync(new ListVisitsOnDateQuery(DateOnly.MinValue), CancellationToken.None);
        await handler.HandleAsync(new ListVisitsOnDateQuery(DateOnly.MaxValue), CancellationToken.None);

        await _reader.Received(1).ListAsync(DateOnly.MinValue, DateOnly.MinValue.AddDays(1), Arg.Any<CancellationToken>());
        await _reader.Received(1).ListAsync(DateOnly.MaxValue.AddDays(-1), DateOnly.MaxValue, Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Returns_an_empty_list_when_the_reader_finds_no_Visits()
    {
        _reader.ListAsync(Arg.Any<DateOnly>(), Arg.Any<DateOnly>(), Arg.Any<CancellationToken>()).Returns([]);
        var handler = new ListVisitsOnDateQueryHandler(_reader);

        Assert.Empty(await handler.HandleAsync(new ListVisitsOnDateQuery(new DateOnly(2026, 11, 27)), CancellationToken.None));
    }
}