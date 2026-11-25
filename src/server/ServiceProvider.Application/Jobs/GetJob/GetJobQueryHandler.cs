namespace ServiceProvider.Application.Jobs.GetJob;

/// <summary>
/// Reads one Job with its Visits (Story 3.1). Another Provider's id finds nothing, exactly like an id that does not exist.
/// </summary>
/// <remarks>Stub (3.1-T1a): implemented in 3.1-T1b.</remarks>
public sealed class GetJobQueryHandler(IJobRepository repository)
{
    /// <returns>The Job, or null for a missing or another Provider's id.</returns>
    public Task<JobDetails?> HandleAsync(GetJobQuery query, CancellationToken cancellationToken)
    {
        // Keeps the constructor contract without a "parameter is unread" warning until 3.1-T1b uses it.
        _ = repository;
        throw new NotImplementedException();
    }
}