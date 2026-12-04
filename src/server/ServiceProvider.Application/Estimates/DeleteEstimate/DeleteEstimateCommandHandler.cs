namespace ServiceProvider.Application.Estimates.DeleteEstimate;

/// <summary>Deletes a Draft Estimate with its Line items (Story 4.4).</summary>
public sealed class DeleteEstimateCommandHandler(IEstimateRepository repository)
{
    public Task<DeleteEstimateResult> HandleAsync(DeleteEstimateCommand command, CancellationToken cancellationToken)
    {
        // Compile stub: the repository is used by the real handler.
        _ = repository;
        throw new NotImplementedException();
    }
}