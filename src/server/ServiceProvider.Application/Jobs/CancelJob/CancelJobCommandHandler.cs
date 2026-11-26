using ServiceProvider.Application.Providers;

namespace ServiceProvider.Application.Jobs.CancelJob;

/// <summary>
/// Cancels a Job of the signed-in Provider (Story 3.5, Design Note 3.5-T1a). Today comes from the Provider's saved time
/// zone. The order is: Job not found, an older version, then the Job rule (a Completed or Canceled Job is refused); one save,
/// which raises the Job's version; the Job is then read back. Nothing is sent to the Customer.
/// </summary>
/// <remarks>Stub (3.5-T1a): implemented in 3.5-T1b.</remarks>
public sealed class CancelJobCommandHandler(
    IJobRepository repository,
    IProviderRepository providerRepository,
    ICurrentProvider currentProvider,
    TimeProvider timeProvider)
{
    public Task<JobStatusChangeResult> HandleAsync(CancelJobCommand command, CancellationToken cancellationToken)
    {
        // Keeps the constructor contract without a "parameter is unread" warning until 3.5-T1b uses them.
        _ = (repository, providerRepository, currentProvider, timeProvider);
        throw new NotImplementedException();
    }
}