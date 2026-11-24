using ServiceProvider.Application.Providers;

namespace ServiceProvider.Application.Jobs.CreateJob;

/// <summary>
/// Creates a Job of the signed-in Provider with its Visits (Story 3.1, Design Note 3.1-T1a/T1b). The input is validated
/// before anything is loaded; the Customer must be the Provider's own; the creation day comes from the Provider's saved
/// time zone; the Job and its Visits are saved at once and then read back, so the answer is what a later read returns.
/// </summary>
/// <remarks>Stub (3.1-T1a): implemented in 3.1-T1b.</remarks>
public sealed class CreateJobCommandHandler(
    IJobRepository repository,
    IProviderRepository providerRepository,
    ICurrentProvider currentProvider,
    TimeProvider timeProvider)
{
    public Task<CreateJobResult> HandleAsync(CreateJobCommand command, CancellationToken cancellationToken)
    {
        // Keeps the constructor contract without a "parameter is unread" warning until 3.1-T1b uses them.
        _ = (repository, providerRepository, currentProvider, timeProvider);
        throw new NotImplementedException();
    }
}