namespace ServiceProvider.Application.Jobs;

/// <summary>
/// Outcome of creating a Job: the saved Job as read back, or field errors (an unknown or another Provider's Customer is
/// a field error too, Design Note 3.1-T1a/T1b, decision D2). Expected outcomes, not exceptions; the API maps each one to
/// a response.
/// </summary>
public sealed class CreateJobResult
{
    private CreateJobResult(CreateJobStatus status, JobDetails? job, IReadOnlyList<JobError> errors)
    {
        Status = status;
        Job = job;
        Errors = errors;
    }

    public CreateJobStatus Status { get; }

    /// <summary>The saved Job; set only when <see cref="Status"/> is <see cref="CreateJobStatus.Created"/>.</summary>
    public JobDetails? Job { get; }

    /// <summary>Every field error; set only when <see cref="Status"/> is <see cref="CreateJobStatus.Invalid"/>.</summary>
    public IReadOnlyList<JobError> Errors { get; }

    public static CreateJobResult Created(JobDetails job) => new(CreateJobStatus.Created, job, []);

    public static CreateJobResult Invalid(IReadOnlyList<JobError> errors) => new(CreateJobStatus.Invalid, null, errors);
}

/// <summary>How creating a Job ended.</summary>
public enum CreateJobStatus
{
    /// <summary>The Job and its Visits are saved.</summary>
    Created,

    /// <summary>The input breaks a rule or names no Customer of the Provider; nothing was saved.</summary>
    Invalid,
}