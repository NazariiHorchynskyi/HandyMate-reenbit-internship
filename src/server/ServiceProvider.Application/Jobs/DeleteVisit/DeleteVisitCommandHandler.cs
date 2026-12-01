using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Jobs.DeleteVisit;

/// <summary>
/// Deletes a Visit (Story 3.3, Design Notes 3.3-T1a/T1b). The local time now comes from the Provider's saved time zone.
/// The order is: Job or Visit not found, then the Job rules (a Visit that is over is locked, checked before the only
/// Visit); one save, which also raises the Job's version.
/// </summary>
public sealed class DeleteVisitCommandHandler(
    IJobRepository repository,
    IProviderRepository providerRepository,
    ICurrentProvider currentProvider,
    TimeProvider timeProvider)
{
    public async Task<VisitDeleteResult> HandleAsync(DeleteVisitCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // Every endpoint requires a token with a valid provider_id, so a missing one is a bug, not an expected outcome.
        var providerId = currentProvider.ProviderId
            ?? throw new InvalidOperationException("A Visit can be deleted only by a signed-in Provider.");

        // The signed-in Provider's own row always exists; only a deleted account could miss it.
        var provider = await providerRepository.FindAsync(providerId, cancellationToken)
            ?? throw new InvalidOperationException("The signed-in Provider was not found.");

        // A Visit is locked by the Provider's local date and time (Design Note 3.3-T1b, decision D1).
        var localNow = JobRules.NowIn(timeProvider.GetUtcNow(), provider.TimeZoneId);

        // Through the isolation filter; a Visit id that is not among the Job's Visits is another Job's or already deleted.
        var job = await repository.FindAsync(command.JobId, cancellationToken);
        if (job is null || !job.Visits.Any(visit => visit.Id == command.VisitId))
        {
            return VisitDeleteResult.NotFound();
        }

        try
        {
            job.RemoveVisit(command.VisitId, localNow);
        }
        catch (VisitRuleException exception)
        {
            return VisitDeleteResult.Invalid([VisitRuleErrors.From(exception.Rule)]);
        }

        // Another save of the Job (an add or a delete on another device) after the load is caught by the database.
        return await repository.SaveChangesAsync(cancellationToken)
            ? VisitDeleteResult.Deleted()
            : VisitDeleteResult.ChangedElsewhere();
    }
}