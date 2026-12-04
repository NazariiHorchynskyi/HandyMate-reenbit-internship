namespace ServiceProvider.Application.Estimates.GenerateEstimateLink;

/// <summary>
/// Outcome of Generate link (Story 4.6, Design Note 4.6-T1): the Estimate with its working link, refused by the Draft rule,
/// not found, or changed elsewhere. Expected outcomes, not exceptions; the API maps each one to a response.
/// </summary>
public sealed class GenerateEstimateLinkResult
{
    private GenerateEstimateLinkResult(GenerateEstimateLinkStatus status, EstimateDetails? estimate, IReadOnlyList<EstimateError> errors)
    {
        Status = status;
        Estimate = estimate;
        Errors = errors;
    }

    public GenerateEstimateLinkStatus Status { get; }

    /// <summary>The Estimate read back, with its link; set only when <see cref="Status"/> is <see cref="GenerateEstimateLinkStatus.Generated"/>.</summary>
    public EstimateDetails? Estimate { get; }

    /// <summary>Every error; set only when <see cref="Status"/> is <see cref="GenerateEstimateLinkStatus.Invalid"/>.</summary>
    public IReadOnlyList<EstimateError> Errors { get; }

    public static GenerateEstimateLinkResult Generated(EstimateDetails estimate) => new(GenerateEstimateLinkStatus.Generated, estimate, []);

    public static GenerateEstimateLinkResult Invalid(IReadOnlyList<EstimateError> errors) => new(GenerateEstimateLinkStatus.Invalid, null, errors);

    public static GenerateEstimateLinkResult NotFound() => new(GenerateEstimateLinkStatus.NotFound, null, []);

    public static GenerateEstimateLinkResult ChangedElsewhere() => new(GenerateEstimateLinkStatus.ChangedElsewhere, null, []);
}

/// <summary>How Generate link ended.</summary>
public enum GenerateEstimateLinkStatus
{
    /// <summary>The Estimate has a working link: a new one, a renewed one, or the one it already had.</summary>
    Generated,

    /// <summary>The Estimate is not a Draft (<c>estimate.not_draft</c> on <c>id</c>); nothing was saved.</summary>
    Invalid,

    /// <summary>The Estimate does not exist or is another Provider's; the two are never told apart.</summary>
    NotFound,

    /// <summary>Another save changed the Estimate after it was loaded, and it has no working link now.</summary>
    ChangedElsewhere,
}