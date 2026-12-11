namespace ServiceProvider.Application.Jobs.ListJobs;

/// <summary>Port: reads the Jobs list rows. Implemented in Infrastructure.</summary>
public interface IJobListReader
{
    /// <summary>
    /// Every Job of the current Provider (<see cref="Providers.ICurrentProvider"/>), by creation day, newest first; Jobs of
    /// the same day newest first too (by the creation time in their ids), then by id. Each comes with its next Visit not yet over at <paramref name="localNow"/>, or its
    /// last Visit when every Visit is over. A Visit is over once its end (its date and end time, a day later when the end is
    /// earlier than the start) is at or before <paramref name="localNow"/>. Another Provider's Jobs are never included.
    /// </summary>
    /// <param name="localNow">The local date and time now in the Provider's time zone (<see cref="Domain.Jobs.JobRules.NowIn"/>).</param>
    /// <param name="cancellationToken">Cancels the read.</param>
    Task<IReadOnlyList<JobListItem>> ListAsync(DateTime localNow, CancellationToken cancellationToken);
}