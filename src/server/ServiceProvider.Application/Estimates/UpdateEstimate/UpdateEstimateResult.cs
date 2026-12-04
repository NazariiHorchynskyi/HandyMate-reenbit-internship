namespace ServiceProvider.Application.Estimates.UpdateEstimate;

/// <summary>
/// Outcome of editing a Draft Estimate (Story 4.4, Design Note 4.4-T1): the Estimate as saved, refused fields or a refused
/// rule, not found, or changed elsewhere. Expected outcomes, not exceptions; the API maps each one to a response.
/// </summary>
public sealed class UpdateEstimateResult
{
    private UpdateEstimateResult(UpdateEstimateStatus status, EstimateDetails? estimate, IReadOnlyList<EstimateError> errors)
    {
        Status = status;
        Estimate = estimate;
        Errors = errors;
    }

    public UpdateEstimateStatus Status { get; }

    /// <summary>The Estimate read back after the save; set only when <see cref="Status"/> is <see cref="UpdateEstimateStatus.Changed"/>.</summary>
    public EstimateDetails? Estimate { get; }

    /// <summary>Every error; set only when <see cref="Status"/> is <see cref="UpdateEstimateStatus.Invalid"/>.</summary>
    public IReadOnlyList<EstimateError> Errors { get; }

    public static UpdateEstimateResult Changed(EstimateDetails estimate) => new(UpdateEstimateStatus.Changed, estimate, []);

    public static UpdateEstimateResult Invalid(IReadOnlyList<EstimateError> errors) => new(UpdateEstimateStatus.Invalid, null, errors);

    public static UpdateEstimateResult NotFound() => new(UpdateEstimateStatus.NotFound, null, []);

    public static UpdateEstimateResult ChangedElsewhere() => new(UpdateEstimateStatus.ChangedElsewhere, null, []);
}

/// <summary>How editing a Draft Estimate ended.</summary>
public enum UpdateEstimateStatus
{
    /// <summary>The Estimate is changed and saved.</summary>
    Changed,

    /// <summary>
    /// Invalid Line items, or the Estimate is not a Draft (an error on <c>id</c>, the Estimate's state); nothing was saved.
    /// </summary>
    Invalid,

    /// <summary>The Estimate does not exist or is another Provider's; the two are never told apart.</summary>
    NotFound,

    /// <summary>The version is older than the Estimate's, or another save changed it after it was loaded.</summary>
    ChangedElsewhere,
}