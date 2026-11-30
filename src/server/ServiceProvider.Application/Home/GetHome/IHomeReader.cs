namespace ServiceProvider.Application.Home.GetHome;

/// <summary>Port: reads the Home screen answer. Implemented in Infrastructure.</summary>
public interface IHomeReader
{
    /// <summary>
    /// The business name and whether any Job exists, with the Visits of the current Provider's
    /// (<see cref="Providers.ICurrentProvider"/>) Active Jobs on the day of <paramref name="localNow"/> and the next 2 days
    /// that are not over at <paramref name="localNow"/> (a Visit is over once its end is at or before it), by date, start
    /// time, the order entered and id. Another Provider's data is never included.
    /// </summary>
    /// <param name="localNow">The local date and time now in the Provider's time zone (<see cref="Domain.Jobs.JobRules.NowIn"/>).</param>
    /// <param name="cancellationToken">Cancels the read.</param>
    Task<HomeData> GetAsync(DateTime localNow, CancellationToken cancellationToken);
}