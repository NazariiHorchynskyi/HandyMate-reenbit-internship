namespace ServiceProvider.Application.Estimates.GenerateEstimateLink;

/// <summary>
/// Generate link for a Draft Estimate of the signed-in Provider (Story 4.6, Design Note 4.6-T1, section 2). The order is: not
/// found, not a Draft (<c>estimate.not_draft</c> on <c>id</c>), then <c>Estimate.GenerateLink</c>; one save only when
/// something changed. A save that lost a race reads the Estimate again: a working link is the answer (a double tap), otherwise
/// changed elsewhere. No <c>version</c>: the link always shows the latest version.
/// </summary>
public sealed class GenerateEstimateLinkCommandHandler(
    IEstimateRepository repository,
    IEstimateReader reader,
    TimeProvider timeProvider)
{
    public Task<GenerateEstimateLinkResult> HandleAsync(GenerateEstimateLinkCommand command, CancellationToken cancellationToken)
    {
        // Compile stub: the dependencies are used by the real handler.
        _ = (repository, reader, timeProvider);
        throw new NotImplementedException();
    }
}