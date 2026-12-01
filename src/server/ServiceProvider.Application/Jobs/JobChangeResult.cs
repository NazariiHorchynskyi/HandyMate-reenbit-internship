namespace ServiceProvider.Application.Jobs;

/// <summary>
/// Outcome of canceling a Job, moving it to Active (Story 3.5) or editing it (Story 3.6, Design Note 3.6-T1, decision F1):
/// the Job as saved, a refused rule or invalid fields, not found, or changed elsewhere. Expected outcomes, not exceptions;
/// the API maps each one to a response. A refused rule is always on <c>id</c> and invalid fields never are (see
/// <see cref="JobChangeStatus.Invalid"/>).
/// </summary>
public sealed class JobChangeResult
{
    private JobChangeResult(JobChangeStatus status, JobDetails? job, IReadOnlyList<JobError> errors)
    {
        Status = status;
        Job = job;
        Errors = errors;
    }

    public JobChangeStatus Status { get; }

    /// <summary>The Job read back after the save; set only when <see cref="Status"/> is <see cref="JobChangeStatus.Changed"/>.</summary>
    public JobDetails? Job { get; }

    /// <summary>Every error; set only when <see cref="Status"/> is <see cref="JobChangeStatus.Invalid"/>.</summary>
    public IReadOnlyList<JobError> Errors { get; }

    public static JobChangeResult Changed(JobDetails job) => new(JobChangeStatus.Changed, job, []);

    public static JobChangeResult Invalid(IReadOnlyList<JobError> errors) => new(JobChangeStatus.Invalid, null, errors);

    public static JobChangeResult NotFound() => new(JobChangeStatus.NotFound, null, []);

    public static JobChangeResult ChangedElsewhere() => new(JobChangeStatus.ChangedElsewhere, null, []);
}