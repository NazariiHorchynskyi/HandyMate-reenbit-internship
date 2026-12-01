using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Jobs.AddVisit;

/// <summary>
/// Adds a Visit to a Job of the signed-in Provider (Story 3.3, Design Notes 3.3-T1a/T1b). The local time now comes from
/// the Provider's saved time zone. The order is: validation (a Visit that would already be over is
/// <see cref="JobErrorCodes.VisitDateInPast"/>), Job not found, then the Job rule (a 6th Visit is refused); one save, which
/// also raises the Job's version, so a second device adding at the same time gets changed elsewhere. Overlapping Visits
/// are saved.
/// </summary>
public sealed class AddVisitCommandHandler(
    IJobRepository repository,
    IProviderRepository providerRepository,
    ICurrentProvider currentProvider,
    TimeProvider timeProvider)
{
    public async Task<VisitChangeResult> HandleAsync(AddVisitCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // Every endpoint requires a token with a valid provider_id, so a missing one is a bug, not an expected outcome.
        var providerId = currentProvider.ProviderId
            ?? throw new InvalidOperationException("A Visit can be added only by a signed-in Provider.");

        // The signed-in Provider's own row always exists; only a deleted account could miss it.
        var provider = await providerRepository.FindAsync(providerId, cancellationToken)
            ?? throw new InvalidOperationException("The signed-in Provider was not found.");

        // A Visit is locked by the Provider's local date and time (Design Note 3.3-T1b, decision D1).
        var utcNow = timeProvider.GetUtcNow();
        var localNow = JobRules.NowIn(utcNow, provider.TimeZoneId);

        // Before loading: the answer to bad input does not depend on whether the Job exists.
        var input = command.Visit;
        var errors = VisitValidator.Validate(input, localNow);
        if (errors.Count > 0)
        {
            return VisitChangeResult.Invalid(errors);
        }

        // Through the isolation filter: a missing and another Provider's Job give the same answer.
        var job = await repository.FindAsync(command.JobId, cancellationToken);
        if (job is null)
        {
            return VisitChangeResult.NotFound();
        }

        Visit visit;
        try
        {
            visit = job.AddVisit(new VisitInput(input.Date!.Value, input.StartTime!.Value, input.EndTime!.Value, input.Purpose!), utcNow, localNow);
        }
        catch (VisitRuleException exception)
        {
            return VisitChangeResult.Invalid([VisitRuleErrors.From(exception.Rule)]);
        }

        // Another save of the Job (an add or a delete on another device) after the load is caught by the database.
        return await repository.SaveChangesAsync(cancellationToken)
            ? VisitChangeResult.Saved(VisitDetails.From(visit))
            : VisitChangeResult.ChangedElsewhere();
    }
}