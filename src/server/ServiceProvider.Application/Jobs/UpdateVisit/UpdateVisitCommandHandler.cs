using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Jobs.UpdateVisit;

/// <summary>
/// Replaces every field of a Visit (Story 3.3, Design Notes 3.3-T1a/T1b). The local time now comes from the Provider's
/// saved time zone. The order is: validation (a Visit that would already be over is
/// <see cref="JobErrorCodes.VisitDateInPast"/>), Job or Visit not found, an older version, then the Job rule (a Visit that
/// is over is locked); one save, which raises only the Visit's version.
/// </summary>
public sealed class UpdateVisitCommandHandler(
    IJobRepository repository,
    IProviderRepository providerRepository,
    ICurrentProvider currentProvider,
    TimeProvider timeProvider)
{
    public async Task<VisitChangeResult> HandleAsync(UpdateVisitCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // Every endpoint requires a token with a valid provider_id, so a missing one is a bug, not an expected outcome.
        var providerId = currentProvider.ProviderId
            ?? throw new InvalidOperationException("A Visit can be changed only by a signed-in Provider.");

        // The signed-in Provider's own row always exists; only a deleted account could miss it.
        var provider = await providerRepository.FindAsync(providerId, cancellationToken)
            ?? throw new InvalidOperationException("The signed-in Provider was not found.");

        // A Visit is locked by the Provider's local date and time (Design Note 3.3-T1b, decision D1).
        var localNow = JobRules.NowIn(timeProvider.GetUtcNow(), provider.TimeZoneId);

        // Before loading: the answer to bad input does not depend on whether the Job or the Visit exists.
        var input = command.Visit;
        var errors = VisitValidator.Validate(input, localNow);
        if (errors.Count > 0)
        {
            return VisitChangeResult.Invalid(errors);
        }

        // Through the isolation filter; a Visit id that is not among the Job's Visits is another Job's or deleted.
        var job = await repository.FindAsync(command.JobId, cancellationToken);
        var visit = job?.Visits.FirstOrDefault(each => each.Id == command.VisitId);
        if (job is null || visit is null)
        {
            return VisitChangeResult.NotFound();
        }

        if (visit.Version != command.Version)
        {
            return VisitChangeResult.ChangedElsewhere();
        }

        try
        {
            job.UpdateVisit(
                visit.Id,
                new VisitInput(input.Date!.Value, input.StartTime!.Value, input.EndTime!.Value, input.Purpose!),
                localNow);
        }
        catch (VisitRuleException exception)
        {
            return VisitChangeResult.Invalid([VisitRuleErrors.From(exception.Rule)]);
        }

        // A save that got in between the version check above and this one is caught by the database.
        return await repository.SaveChangesAsync(cancellationToken)
            ? VisitChangeResult.Saved(VisitDetails.From(visit))
            : VisitChangeResult.ChangedElsewhere();
    }
}