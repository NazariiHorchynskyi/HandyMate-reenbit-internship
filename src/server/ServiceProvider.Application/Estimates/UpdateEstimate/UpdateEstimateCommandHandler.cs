using ServiceProvider.Application.Providers;

namespace ServiceProvider.Application.Estimates.UpdateEstimate;

/// <summary>Edits a Draft Estimate (Story 4.4).</summary>
public sealed class UpdateEstimateCommandHandler(
    IEstimateRepository repository,
    IProviderRepository providerRepository,
    IEstimateReader reader,
    ICurrentProvider currentProvider,
    TimeProvider timeProvider)
{
    public Task<UpdateEstimateResult> HandleAsync(UpdateEstimateCommand command, CancellationToken cancellationToken)
    {
        // Compile stub: the dependencies are used by the real handler.
        _ = (repository, providerRepository, reader, currentProvider, timeProvider);
        throw new NotImplementedException();
    }
}