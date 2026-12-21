using ServiceProvider.Application.Notifications;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Notifications;

namespace ServiceProvider.Application.Estimates.PublicEstimates.AnswerEstimate;

/// <summary>
/// The Customer approves or rejects an Estimate from the link (Stories 4.8 and 4.9, Design Note 4.8-T1, section 2). One flow with
/// the read of 4.7-T1: the token shape, the lookup, Canceled, already answered, a Draft needs a working link, a stale version,
/// then the comment of a rejection. An approval also makes the Job's Pending Invoice in the same save (Story 5.1, Design Note
/// 5.1-T1, section 2), unless the Job already has one (decision 1).
/// </summary>
public sealed class AnswerEstimateCommandHandler(
    IPublicEstimateRepository repository,
    IPublicEstimateReader reader,
    TimeProvider timeProvider,
    IRealtimePublisher realtime)
{
    /// <summary>
    /// How many times the answer is tried when another save got in between (review of PR #490). Only a save that lost to the
    /// Provider's version alone saves on a later try; one that lost to the Estimate's own version is refused by the checks again.
    /// </summary>
    public const int MaxSaveAttempts = 3;

    public async Task<AnswerEstimateResult> HandleAsync(AnswerEstimateCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // The clock is read once: the link check and the day of the answer use the same moment.
        var now = timeProvider.GetUtcNow();
        if (!DocumentLinkToken.IsWellFormed(command.Token))
        {
            return AnswerEstimateResult.LinkExpired();
        }

        // Each attempt loads again by the token and runs every check again (Design Note 1.5-T1, decision D, as onboarding). An
        // approval raises the Provider's version (the next Invoice number), so a Provider save in between (a profile, Tax settings,
        // an Estimate, another approval) loses this save although the Estimate did not change: the next attempt saves. An Estimate
        // that changed fails the version check below and stays "changed elsewhere". A lost save forgets everything tracked, so the
        // event and the Invoice are never added twice.
        for (var attempt = 1; attempt <= MaxSaveAttempts; attempt++)
        {
            Notification notification;
            Invoice? invoice = null;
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

            if (command.Answer == EstimateAnswer.Approve)
            {
                // Only an answer that passed every check loads what the Invoice needs (Design Note 5.1-T1, section 2, step 2).
                var source = await repository.FindInvoiceSourceAsync(estimate, cancellationToken);
                if (source is null)
                {
                    // The Job was deleted after the lookup: nothing is saved, and the row as it is now decides the answer.
                    return await LostSaveAsync(command.Token, now, cancellationToken);
                }

                repository.AddEvent(estimate.Approve(now, target.TimeZoneId));

                // Inside the loop with the event (Story 6.7, Design Note 6.7-T1, risk 4): a lost save forgets it, so a retried
                // save writes exactly one row.
                notification = NotificationMapper.ForEstimate(estimate, EstimateEventType.EstimateApproved, target.JobTitle, now);
                repository.AddNotification(notification);

                // One Invoice per Job: approved again after Cancel and Move to Active keeps the one it has (decision 1).
                if (source.Job.Invoice is null)
                {
                    invoice = Invoice.CreateFromEstimate(source.Provider, source.Job, estimate, now);
                    repository.AddInvoice(invoice);
                }
            }
            else
            {
                repository.AddEvent(estimate.Reject(command.Comment, now, target.TimeZoneId));
                notification = NotificationMapper.ForEstimate(estimate, EstimateEventType.EstimateNotApproved, target.JobTitle, now);
                repository.AddNotification(notification);
            }

            if (await repository.SaveChangesAsync(cancellationToken) != EstimateSaveResult.Saved)
            {
                continue;
            }

            // Only the attempt that saved sends, once (Story 6.7, live updates T1 and T3): the notification, the Estimate's answer
            // and the Created of the Invoice an approval made (no Customer page has its link yet, so no VersionChanged for it). The
            // Provider is the saved documents', never a signed-in one. Sent together, so a stalled send delays the answer once.
            var change = command.Answer == EstimateAnswer.Approve ? DocumentChange.Approved : DocumentChange.Rejected;
            List<Task> hints =
            [
                realtime.NotificationCreatedAsync(notification, estimate.JobId, cancellationToken),
                realtime.DocumentChangedAsync(RealtimeDocumentChange.Of(estimate, change), cancellationToken),
            ];
            if (invoice is not null)
            {
                hints.Add(realtime.DocumentChangedAsync(RealtimeDocumentChange.Of(invoice, DocumentChange.Created), cancellationToken));
            }

            await Task.WhenAll(hints);

            // The answer is saved. A read-back that finds nothing (the row went away in between) is not "changed elsewhere", which
            // would ask the Customer to answer again: it is the answer just saved, as the next tap would hear. A read-back that
            // throws stays a 500; the save is done, and the next tap gets "already answered" (Design Note 4.8-T1, review of PR #446).
            var record = await reader.FindAsync(command.Token, cancellationToken);
            return record is null ? AnswerEstimateResult.AlreadyAnswered(AnswerOf(estimate)) : AnswerEstimateResult.Answered(record.View);
        }

        // Every attempt lost its save: the row as it is now decides.
        return await LostSaveAsync(command.Token, now, cancellationToken);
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