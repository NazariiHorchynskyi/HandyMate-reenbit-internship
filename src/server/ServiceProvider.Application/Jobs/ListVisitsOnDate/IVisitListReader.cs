namespace ServiceProvider.Application.Jobs.ListVisitsOnDate;

/// <summary>Port: reads the Provider's Visits in a range of days, across Jobs. Implemented in Infrastructure.</summary>
public interface IVisitListReader
{
    /// <summary>
    /// The Visits of the current Provider's Jobs (<see cref="Providers.ICurrentProvider"/>) dated from
    /// <paramref name="firstDay"/> to <paramref name="lastDay"/>, both included, sorted by date, start time, Job id and Visit id.
    /// Another Provider's Visits are never included.
    /// </summary>
    Task<IReadOnlyList<DayVisit>> ListAsync(DateOnly firstDay, DateOnly lastDay, CancellationToken cancellationToken);
}