namespace ServiceProvider.Application.Estimates.DeleteEstimate;

/// <summary>
/// Outcome of deleting a Draft Estimate (Story 4.4, Design Note 4.4-T1): deleted, refused by the Draft rule, not found, or
/// changed elsewhere. Expected outcomes, not exceptions; the API maps each one to a response.
/// </summary>
public sealed class DeleteEstimateResult
{
    private DeleteEstimateResult(DeleteEstimateStatus status, IReadOnlyList<EstimateError> errors)
    {
        Status = status;
        Errors = errors;
    }

    public DeleteEstimateStatus Status { get; }

    /// <summary>Every error; set only when <see cref="Status"/> is <see cref="DeleteEstimateStatus.Invalid"/>.</summary>
    public IReadOnlyList<EstimateError> Errors { get; }

    public static DeleteEstimateResult Deleted() => new(DeleteEstimateStatus.Deleted, []);

    public static DeleteEstimateResult Invalid(IReadOnlyList<EstimateError> errors) => new(DeleteEstimateStatus.Invalid, errors);

    public static DeleteEstimateResult NotFound() => new(DeleteEstimateStatus.NotFound, []);

    public static DeleteEstimateResult ChangedElsewhere() => new(DeleteEstimateStatus.ChangedElsewhere, []);
}

/// <summary>How deleting a Draft Estimate ended.</summary>
public enum DeleteEstimateStatus
{
    /// <summary>The Estimate and its Line items are deleted.</summary>
    Deleted,

    /// <summary>The Estimate is not a Draft (<c>estimate.not_draft</c> on <c>id</c>) or its Job has an Invoice (<c>estimate.invoiced</c>); nothing was deleted.</summary>
    Invalid,

    /// <summary>The Estimate does not exist, was already deleted, or is another Provider's; the cases are never told apart.</summary>
    NotFound,

    /// <summary>The version is older than the Estimate's, or another save changed it after it was loaded.</summary>
    ChangedElsewhere,
}