using ServiceProvider.Application.Providers;

namespace ServiceProvider.Application.Jobs.AddVisit;

/// <summary>
/// Adds a Visit to a Job of the signed-in Provider (Story 3.3, Design Note 3.3-T1a). Today comes from the Provider's saved
/// time zone. The order is: validation, Job not found, then the Job rule (a 6th Visit is refused); one save, which also
/// raises the Job's version. Overlapping Visits are saved.
/// </summary>
/// <remarks>Stub (3.3-T1a): implemented in 3.3-T1b.</remarks>
public sealed class AddVisitCommandHandler(
    IJobRepository repository,
    IProviderRepository providerRepository,
    ICurrentProvider currentProvider,
    TimeProvider timeProvider)
{
    public Task<VisitChangeResult> HandleAsync(AddVisitCommand command, CancellationToken cancellationToken)
    {
        // Keeps the constructor contract without a "parameter is unread" warning until 3.3-T1b uses them.
        _ = (repository, providerRepository, currentProvider, timeProvider);
        throw new NotImplementedException();
    }
}