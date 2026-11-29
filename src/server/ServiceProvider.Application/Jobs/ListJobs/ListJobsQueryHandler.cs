using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Providers.GetProvider;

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
    public Task<JobList> HandleAsync(ListJobsQuery query, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(query);

        // Keeps the constructor contract without a "parameter is unread" warning until commit (b) uses them.
        _ = (reader, providerReader, currentProvider, timeProvider, cancellationToken);
        throw new NotImplementedException();
    }
}