namespace ServiceProvider.Application.Jobs;

/// <summary>
/// Outcome of deleting a Visit (Story 3.3, Design Note 3.3-T1a): deleted, refused by a Job rule, not found, or changed
/// elsewhere. Expected outcomes, not exceptions; the API maps each one to a response.
/// </summary>
public sealed class VisitDeleteResult
{
    private VisitDeleteResult(VisitDeleteStatus status, IReadOnlyList<JobError> errors)
    {
        Status = status;
        Errors = errors;
    }

    public VisitDeleteStatus Status { get; }

    /// <summary>Every error; set only when <see cref="Status"/> is <see cref="VisitDeleteStatus.Invalid"/>.</summary>
    public IReadOnlyList<JobError> Errors { get; }

    public static VisitDeleteResult Deleted() => new(VisitDeleteStatus.Deleted, []);

    public static VisitDeleteResult Invalid(IReadOnlyList<JobError> errors) => new(VisitDeleteStatus.Invalid, errors);

    public static VisitDeleteResult NotFound() => new(VisitDeleteStatus.NotFound, []);

    public static VisitDeleteResult ChangedElsewhere() => new(VisitDeleteStatus.ChangedElsewhere, []);
}