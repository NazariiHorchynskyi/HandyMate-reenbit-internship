namespace ServiceProvider.Application.Estimates.PublicEstimates.AnswerEstimate;

/// <summary>
/// The Customer approves or rejects an Estimate from the link (Stories 4.8 and 4.9, Design Note 4.8-T1, section 2). One flow with
/// the read of 4.7-T1: the token shape, the lookup, Canceled, already answered, a Draft needs a working link, a stale version,
/// then the comment of a rejection.
/// </summary>
public sealed class AnswerEstimateCommandHandler(IPublicEstimateRepository repository, IPublicEstimateReader reader, TimeProvider timeProvider)
{
    // Stub (4.8-T1, commit A): built in commit B.
    public Task<AnswerEstimateResult> HandleAsync(AnswerEstimateCommand command, CancellationToken cancellationToken)
    {
        _ = (repository, reader, timeProvider, command, cancellationToken);
        throw new NotImplementedException();
    }
}