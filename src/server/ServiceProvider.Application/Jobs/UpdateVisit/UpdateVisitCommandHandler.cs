using ServiceProvider.Application.Providers;

namespace ServiceProvider.Application.Jobs.UpdateVisit;

/// <summary>
/// Replaces every field of a Visit (Story 3.3, Design Note 3.3-T1a). The order is: validation (today comes from the
/// Provider's saved time zone), Job or Visit not found, an older version, then the Job rule (a Visit dated before today is
/// locked); one save, which raises only the Visit's version.
/// </summary>
/// <remarks>Stub (3.3-T1a): implemented in 3.3-T1b.</remarks>
public sealed class UpdateVisitCommandHandler(
    IJobRepository repository,
    IProviderRepository providerRepository,
    ICurrentProvider currentProvider,
    TimeProvider timeProvider)
{
    public Task<VisitChangeResult> HandleAsync(UpdateVisitCommand command, CancellationToken cancellationToken)
    {
        // Keeps the constructor contract without a "parameter is unread" warning until 3.3-T1b uses them.
        _ = (repository, providerRepository, currentProvider, timeProvider);
        throw new NotImplementedException();
    }
}