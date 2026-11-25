using ServiceProvider.Application.Providers;

namespace ServiceProvider.Application.Jobs.DeleteVisit;

/// <summary>
/// Deletes a Visit (Story 3.3, Design Note 3.3-T1a). Today comes from the Provider's saved time zone. The order is: Job or
/// Visit not found, then the Job rules (the only Visit, or a Visit dated before today, is refused); one save, which also
/// raises the Job's version.
/// </summary>
/// <remarks>Stub (3.3-T1a): implemented in 3.3-T1b.</remarks>
public sealed class DeleteVisitCommandHandler(
    IJobRepository repository,
    IProviderRepository providerRepository,
    ICurrentProvider currentProvider,
    TimeProvider timeProvider)
{
    public Task<VisitDeleteResult> HandleAsync(DeleteVisitCommand command, CancellationToken cancellationToken)
    {
        // Keeps the constructor contract without a "parameter is unread" warning until 3.3-T1b uses them.
        _ = (repository, providerRepository, currentProvider, timeProvider);
        throw new NotImplementedException();
    }
}