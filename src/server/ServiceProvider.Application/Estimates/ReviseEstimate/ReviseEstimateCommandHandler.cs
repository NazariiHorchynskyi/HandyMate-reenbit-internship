using ServiceProvider.Application.Providers;

namespace ServiceProvider.Application.Estimates.ReviseEstimate;

/// <summary>Revises a Not approved Estimate of the signed-in Provider (Story 4.11, Design Note 4.11-T1). Stub: not built yet.</summary>
public sealed class ReviseEstimateCommandHandler(
    IEstimateRepository repository,
    IProviderRepository providerRepository,
    IEstimateReader reader,
    ICurrentProvider currentProvider,
    TimeProvider timeProvider)
{
    public Task<ReviseEstimateResult> HandleAsync(ReviseEstimateCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);
        _ = (repository, providerRepository, reader, currentProvider, timeProvider, cancellationToken);
        throw new NotImplementedException();
    }
}