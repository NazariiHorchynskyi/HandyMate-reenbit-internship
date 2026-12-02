namespace ServiceProvider.Application.Jobs;

/// <summary>
/// Outcome of deleting a Job (Story 3.6, Design Note 3.6-T1, decision F1): deleted, refused by a Job rule, not found, or
/// changed elsewhere. Expected outcomes, not exceptions; the API maps each one to a response.
/// </summary>
public sealed class JobDeleteResult
{
    private JobDeleteResult(JobDeleteStatus status, IReadOnlyList<JobError> errors)
    {
        Status = status;
        Errors = errors;
    }

    public JobDeleteStatus Status { get; }

    /// <summary>Every error; set only when <see cref="Status"/> is <see cref="JobDeleteStatus.Invalid"/>.</summary>
    public IReadOnlyList<JobError> Errors { get; }

    public static JobDeleteResult Deleted() => new(JobDeleteStatus.Deleted, []);

    public static JobDeleteResult Invalid(IReadOnlyList<JobError> errors) => new(JobDeleteStatus.Invalid, errors);

    public static JobDeleteResult NotFound() => new(JobDeleteStatus.NotFound, []);

    public static JobDeleteResult ChangedElsewhere() => new(JobDeleteStatus.ChangedElsewhere, []);
}