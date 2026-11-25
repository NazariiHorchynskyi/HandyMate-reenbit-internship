namespace ServiceProvider.Application.Jobs;

/// <summary>
/// Outcome of adding or updating a Visit (Story 3.3, Design Note 3.3-T1a): the saved Visit, errors, not found, or changed
/// elsewhere. Expected outcomes, not exceptions; the API maps each one to a response.
/// </summary>
public sealed class VisitChangeResult
{
    private VisitChangeResult(VisitChangeStatus status, VisitDetails? visit, IReadOnlyList<JobError> errors)
    {
        Status = status;
        Visit = visit;
        Errors = errors;
    }

    public VisitChangeStatus Status { get; }

    /// <summary>The saved Visit; set only when <see cref="Status"/> is <see cref="VisitChangeStatus.Saved"/>.</summary>
    public VisitDetails? Visit { get; }

    /// <summary>Every error; set only when <see cref="Status"/> is <see cref="VisitChangeStatus.Invalid"/>.</summary>
    public IReadOnlyList<JobError> Errors { get; }

    public static VisitChangeResult Saved(VisitDetails visit) => new(VisitChangeStatus.Saved, visit, []);

    public static VisitChangeResult Invalid(IReadOnlyList<JobError> errors) => new(VisitChangeStatus.Invalid, null, errors);

    public static VisitChangeResult NotFound() => new(VisitChangeStatus.NotFound, null, []);

    public static VisitChangeResult ChangedElsewhere() => new(VisitChangeStatus.ChangedElsewhere, null, []);
}