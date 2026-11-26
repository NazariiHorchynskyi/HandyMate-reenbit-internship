namespace ServiceProvider.Application.Jobs.MoveToActive;

/// <summary>
/// Moves a Canceled Job of the signed-in Provider back to Active (Story 3.5, Design Note 3.5-T1a). The order is: Job not
/// found, an older version, then the Job rule (only a Canceled Job moves); one save, which raises the Job's version; the Job
/// is then read back.
/// </summary>
/// <remarks>Stub (3.5-T1a): implemented in 3.5-T1b.</remarks>
public sealed class MoveToActiveCommandHandler(IJobRepository repository)
{
    public Task<JobStatusChangeResult> HandleAsync(MoveToActiveCommand command, CancellationToken cancellationToken)
    {
        // Keeps the constructor contract without a "parameter is unread" warning until 3.5-T1b uses it.
        _ = repository;
        throw new NotImplementedException();
    }
}