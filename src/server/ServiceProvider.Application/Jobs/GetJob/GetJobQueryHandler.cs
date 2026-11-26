namespace ServiceProvider.Application.Jobs.GetJob;

/// <summary>
/// Reads one Job with its Visits (Story 3.1). Another Provider's id finds nothing, exactly like an id that does not exist.
/// </summary>
public sealed class GetJobQueryHandler(IJobRepository repository)
{
    /// <returns>The Job, or null for a missing or another Provider's id.</returns>
    public Task<JobDetails?> HandleAsync(GetJobQuery query, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(query);

        return repository.GetAsync(query.JobId, cancellationToken);
    }
}