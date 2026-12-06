using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Application.Estimates.PublicEstimates.AnswerEstimate;

/// <summary>
/// The Customer approves or rejects an Estimate from the link (Stories 4.8 and 4.9, Design Note 4.8-T1, section 2). One flow with
/// the read of 4.7-T1: the token shape, the lookup, Canceled, already answered, a Draft needs a working link, a stale version,
/// then the comment of a rejection.
/// </summary>
public sealed class AnswerEstimateCommandHandler(IPublicEstimateRepository repository, IPublicEstimateReader reader, TimeProvider timeProvider)
{
    public async Task<AnswerEstimateResult> HandleAsync(AnswerEstimateCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // The clock is read once: the link check and the day of the answer use the same moment.
        var now = timeProvider.GetUtcNow();
        if (!EstimateLinkToken.IsWellFormed(command.Token))
        {
            return AnswerEstimateResult.LinkExpired();
        }

        var target = await repository.FindByTokenAsync(command.Token, cancellationToken);
        if (target is null)
        {
            return AnswerEstimateResult.LinkExpired();
        }

        var estimate = target.Estimate;
        var link = PublicEstimateQueryHandler.CheckLink(estimate.Status, estimate.LinkExpiresAt, now);
        if (link == PublicEstimateOutcome.Canceled)
        {
            return AnswerEstimateResult.Canceled();
        }

        // Before the version: an answer raises it, so a second tap with the old version still hears "already answered".
        if (IsAnswered(estimate))
        {
            return AnswerEstimateResult.AlreadyAnswered(AnswerOf(estimate));
        }

        if (link == PublicEstimateOutcome.LinkExpired)
        {
            return AnswerEstimateResult.LinkExpired();
        }

        if (command.Version != estimate.Version)
        {
            return AnswerEstimateResult.ChangedElsewhere();
        }

        if (command.Answer == EstimateAnswer.Reject)
        {
            var errors = EstimateCommentValidator.Validate(command.Comment);
            if (errors.Count > 0)
            {
                return AnswerEstimateResult.Invalid(errors);
            }
        }

        var estimateEvent = command.Answer == EstimateAnswer.Approve
            ? estimate.Approve(now, target.TimeZoneId)
            : estimate.Reject(command.Comment, now, target.TimeZoneId);
        repository.AddEvent(estimateEvent);

        if (await repository.SaveChangesAsync(cancellationToken) != EstimateSaveResult.Saved)
        {
            return await LostSaveAsync(command.Token, cancellationToken);
        }

        var record = await reader.FindAsync(command.Token, cancellationToken);
        return record is null ? AnswerEstimateResult.ChangedElsewhere() : AnswerEstimateResult.Answered(record.View);
    }

    // Another save won (an answer, an edit or a Cancel): the row as it is now decides (Design Note 4.8-T1, decision 4). A Cancel
    // is the same 410 as the read, so the Customer is not sent to reload a page that is gone.
    private async Task<AnswerEstimateResult> LostSaveAsync(string token, CancellationToken cancellationToken)
    {
        var current = await repository.FindByTokenAsync(token, cancellationToken);
        if (current?.Estimate.Status == EstimateStatus.Canceled)
        {
            return AnswerEstimateResult.Canceled();
        }

        return current is not null && IsAnswered(current.Estimate)
            ? AnswerEstimateResult.AlreadyAnswered(AnswerOf(current.Estimate))
            : AnswerEstimateResult.ChangedElsewhere();
    }

    private static bool IsAnswered(Estimate estimate) =>
        estimate.Status is EstimateStatus.Approved or EstimateStatus.NotApproved;

    private static PublicEstimateAnswer AnswerOf(Estimate estimate) =>
        new(estimate.ApprovedOn, estimate.NotApprovedOn, estimate.CustomerComment);
}