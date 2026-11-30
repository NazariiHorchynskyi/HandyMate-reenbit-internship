namespace ServiceProvider.Application.Jobs;

/// <summary>
/// Outcome of canceling a Job or moving it to Active (Story 3.5, Design Note 3.5-T1a): the Job as saved, a refused rule,
/// not found, or changed elsewhere. Expected outcomes, not exceptions; the API maps each one to a response.
/// </summary>
public sealed class JobStatusChangeResult
{
    private JobStatusChangeResult(JobStatusChangeStatus status, JobDetails? job, IReadOnlyList<JobError> errors)
    {
        Status = status;
        Job = job;
        Errors = errors;
    }

    public JobStatusChangeStatus Status { get; }

    /// <summary>The Job read back after the save; set only when <see cref="Status"/> is <see cref="JobStatusChangeStatus.Changed"/>.</summary>
    public JobDetails? Job { get; }

    /// <summary>Every error; set only when <see cref="Status"/> is <see cref="JobStatusChangeStatus.Invalid"/>.</summary>
    public IReadOnlyList<JobError> Errors { get; }

    public static JobStatusChangeResult Changed(JobDetails job) => new(JobStatusChangeStatus.Changed, job, []);

    public static JobStatusChangeResult Invalid(IReadOnlyList<JobError> errors) => new(JobStatusChangeStatus.Invalid, null, errors);

    public static JobStatusChangeResult NotFound() => new(JobStatusChangeStatus.NotFound, null, []);

    public static JobStatusChangeResult ChangedElsewhere() => new(JobStatusChangeStatus.ChangedElsewhere, null, []);
}