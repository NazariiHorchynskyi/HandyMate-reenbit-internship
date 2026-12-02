namespace ServiceProvider.Application.Jobs.ListVisitsOnDate;

/// <summary>
/// Lists the signed-in Provider's Visits dated the day before, the day and the next day (Design Note 3.3-T4, decision C2),
/// so the Visit sheet also warns about Visits that run past midnight. The isolation filter in Infrastructure limits the
/// read to the current Provider.
/// </summary>
public sealed class ListVisitsOnDateQueryHandler(IVisitListReader reader)
{
    /// <returns>The Visits sorted by date, start time, Job id and Visit id; empty when there are none.</returns>
    public Task<IReadOnlyList<DayVisit>> HandleAsync(ListVisitsOnDateQuery query, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(query);

        // The day before the first day and the day after the last one do not exist: the range stops there.
        var from = query.Date == DateOnly.MinValue ? query.Date : query.Date.AddDays(-1);
        var to = query.Date == DateOnly.MaxValue ? query.Date : query.Date.AddDays(1);

        return reader.ListAsync(from, to, cancellationToken);
    }
}