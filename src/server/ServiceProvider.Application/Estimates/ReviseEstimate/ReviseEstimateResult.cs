namespace ServiceProvider.Application.Estimates.ReviseEstimate;

/// <summary>
/// Outcome of revising a Not approved Estimate (Story 4.11, Design Note 4.11-T1): the Estimate as saved, refused fields or a
/// refused rule, not found, or changed elsewhere. Expected outcomes, not exceptions; the API maps each one to a response.
/// </summary>
public sealed class ReviseEstimateResult
{
    private ReviseEstimateResult(ReviseEstimateStatus status, EstimateDetails? estimate, IReadOnlyList<EstimateError> errors)
    {
        Status = status;
        Estimate = estimate;
        Errors = errors;
    }

    public ReviseEstimateStatus Status { get; }

    /// <summary>The Estimate read back after the save; set only when <see cref="Status"/> is <see cref="ReviseEstimateStatus.Changed"/>.</summary>
    public EstimateDetails? Estimate { get; }

    /// <summary>Every error; set only when <see cref="Status"/> is <see cref="ReviseEstimateStatus.Invalid"/>.</summary>
    public IReadOnlyList<EstimateError> Errors { get; }

    public static ReviseEstimateResult Changed(EstimateDetails estimate) => new(ReviseEstimateStatus.Changed, estimate, []);

    public static ReviseEstimateResult Invalid(IReadOnlyList<EstimateError> errors) => new(ReviseEstimateStatus.Invalid, null, errors);

    public static ReviseEstimateResult NotFound() => new(ReviseEstimateStatus.NotFound, null, []);

    public static ReviseEstimateResult ChangedElsewhere() => new(ReviseEstimateStatus.ChangedElsewhere, null, []);
}

/// <summary>How revising a Not approved Estimate ended.</summary>
public enum ReviseEstimateStatus
{
    /// <summary>The Estimate is a Draft again with the new Line items, and saved.</summary>
    Changed,

    /// <summary>
    /// Invalid Line items, or the Estimate is not Not approved (an error on <c>id</c>, the Estimate's state); nothing was saved.
    /// </summary>
    Invalid,

    /// <summary>The Estimate does not exist or is another Provider's; the two are never told apart.</summary>
    NotFound,

    /// <summary>The version is older than the Estimate's, or another save changed it after it was loaded.</summary>
    ChangedElsewhere,
}