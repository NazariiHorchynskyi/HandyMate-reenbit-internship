using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Jobs.CreateJob;

/// <summary>
/// Creates a Job of the signed-in Provider with its Visits (Story 3.1, Design Note 3.1-T1a/T1b). The local time now comes
/// from the Provider's saved time zone and is read first, because a Visit already over then is a field error, the same rule
/// as for an added Visit (Design Note 3.3-T1b); the input is then validated, and only a valid one checks that the Customer is the Provider's own. The Job and its Visits are saved
/// at once and then read back, so the answer is what a later read returns.
/// </summary>
public sealed class CreateJobCommandHandler(
    IJobRepository repository,
    IProviderRepository providerRepository,
    ICurrentProvider currentProvider,
    TimeProvider timeProvider)
{
    public async Task<CreateJobResult> HandleAsync(CreateJobCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // Every endpoint requires a token with a valid provider_id, so a missing one is a bug, not an expected outcome.
        var providerId = currentProvider.ProviderId
            ?? throw new InvalidOperationException("A Job can be created only by a signed-in Provider.");

        // The signed-in Provider's own row always exists; only a deleted account could miss it.
        var provider = await providerRepository.FindAsync(providerId, cancellationToken)
            ?? throw new InvalidOperationException("The signed-in Provider was not found.");

        var utcNow = timeProvider.GetUtcNow();
        var localNow = JobRules.NowIn(utcNow, provider.TimeZoneId);

        var input = command.Job;
        var errors = JobValidator.Validate(input, localNow);
        if (errors.Count > 0)
        {
            return CreateJobResult.Invalid(errors);
        }

        // Checked only when every field is valid (agreed on 25 Nov), through the isolation filter: a missing and another
        // Provider's Customer give the same answer.
        if (!await repository.CustomerExistsAsync(input.CustomerId!.Value, cancellationToken))
        {
            return CreateJobResult.Invalid([new JobError(JobErrorCodes.CustomerNotFound, JobValidator.CustomerIdField)]);
        }

        var job = Job.Create(
            providerId,
            input.CustomerId.Value,
            utcNow,
            provider.TimeZoneId,
            input.Address,
            input.Description!,
            [.. input.Visits!.Select(visit => new VisitInput(visit!.Date!.Value, visit.StartTime!.Value, visit.EndTime!.Value, visit.Purpose!))]);
        repository.Add(job);

        // A new row cannot collide with another save's version, so a lost save means the Customer was deleted after the check
        // above (Story 2.3): the same answer as a Customer missing from the start. Anything else is a bug and is thrown.
        if (!await repository.SaveChangesAsync(cancellationToken))
        {
            return await repository.CustomerExistsAsync(input.CustomerId.Value, cancellationToken)
                ? throw new InvalidOperationException("A new Job was reported as changed elsewhere.")
                : CreateJobResult.Invalid([new JobError(JobErrorCodes.CustomerNotFound, JobValidator.CustomerIdField)]);
        }

        // Design Note 3.1-T1a, decision F1: the answer is the saved Job read back, with the Visits in the repository's
        // order.
        var saved = await repository.GetAsync(job.Id, cancellationToken)
            ?? throw new InvalidOperationException("A Job that was just saved could not be read back.");

        return CreateJobResult.Created(saved);
    }
}