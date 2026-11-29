using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Providers.GetProvider;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Jobs.ListJobs;

/// <summary>
/// Lists every Job of the signed-in Provider with the Provider's local date (Story 3.7, Design Note 3.7-T1). The handler
/// owns "now": the clock and the Provider's time zone give the local now (<see cref="Domain.Jobs.JobRules.NowIn"/>), and
/// the reader turns it into the next and the last Visit. Nothing is logged: the rows are personal data.
/// </summary>
public sealed class ListJobsQueryHandler(
    IJobListReader reader,
    IProviderReader providerReader,
    ICurrentProvider currentProvider,
    TimeProvider timeProvider)
{
    /// <returns>Today in the Provider's time zone and the rows, by creation day, newest first; Jobs of the same day in a stable order (empty when there are none).</returns>
    public async Task<JobList> HandleAsync(ListJobsQuery query, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(query);

        // Every endpoint requires a token with a valid provider_id, so a missing one is a bug, not an expected outcome.
        var providerId = currentProvider.ProviderId
            ?? throw new InvalidOperationException("Jobs can be listed only by a signed-in Provider.");

        // The signed-in Provider's own row always exists; only a deleted account could miss it.
        var timeZoneId = await providerReader.FindTimeZoneAsync(providerId, cancellationToken)
            ?? throw new InvalidOperationException("The signed-in Provider was not found.");

        var localNow = JobRules.NowIn(timeProvider.GetUtcNow(), timeZoneId);
        var items = await reader.ListAsync(localNow, cancellationToken);

        return new JobList(DateOnly.FromDateTime(localNow), items);
    }
}