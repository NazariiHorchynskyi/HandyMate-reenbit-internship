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
            return await LostSaveAsync(command.Token, now, cancellationToken);
        }

        // The answer is saved. A read-back that finds nothing (the row went away in between) is not "changed elsewhere", which
        // would ask the Customer to answer again: it is the answer just saved, as the next tap would hear. A read-back that
        // throws stays a 500; the save is done, and the next tap gets "already answered" (Design Note 4.8-T1, review of PR #446).
        var record = await reader.FindAsync(command.Token, cancellationToken);
        return record is null ? AnswerEstimateResult.AlreadyAnswered(AnswerOf(estimate)) : AnswerEstimateResult.Answered(record.View);
    }

    // Another save won (an answer, an edit, a Cancel or a move back to Active): the row as it is now decides, with the same link
    // check as the read (Design Note 4.8-T1, decision 4). A Cancel is the same 410, and a deleted Estimate or a Draft without a
    // working link the same 404, as the read, so the Customer is not sent to reload a page that is gone; only a Draft whose link
    // works is reloaded.
    private async Task<AnswerEstimateResult> LostSaveAsync(string token, DateTimeOffset now, CancellationToken cancellationToken)
    {
        var current = await repository.FindByTokenAsync(token, cancellationToken);
        if (current is null)
        {
            return AnswerEstimateResult.LinkExpired();
        }

        var estimate = current.Estimate;
        var link = PublicEstimateQueryHandler.CheckLink(estimate.Status, estimate.LinkExpiresAt, now);
        if (link == PublicEstimateOutcome.Canceled)
        {
            return AnswerEstimateResult.Canceled();
        }

        if (IsAnswered(estimate))
        {
            return AnswerEstimateResult.AlreadyAnswered(AnswerOf(estimate));
        }

        return link == PublicEstimateOutcome.LinkExpired ? AnswerEstimateResult.LinkExpired() : AnswerEstimateResult.ChangedElsewhere();
    }

    private static bool IsAnswered(Estimate estimate) =>
        estimate.Status is EstimateStatus.Approved or EstimateStatus.NotApproved;

    private static PublicEstimateAnswer AnswerOf(Estimate estimate) =>
        new(estimate.ApprovedOn, estimate.NotApprovedOn, estimate.CustomerComment);
}