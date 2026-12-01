namespace ServiceProvider.Application.Estimates.CreateEstimate;

public sealed class CreateEstimateResult
{
    private CreateEstimateResult(CreateEstimateStatus status, EstimateDetails? estimate, IReadOnlyList<EstimateError> errors)
    {
        Status = status;
        Estimate = estimate;
        Errors = errors;
    }

    public CreateEstimateStatus Status { get; }

    /// <summary>The saved Estimate; set only when <see cref="Status"/> is <see cref="CreateEstimateStatus.Created"/>.</summary>
    public EstimateDetails? Estimate { get; }

    /// <summary>The field errors; set only when <see cref="Status"/> is <see cref="CreateEstimateStatus.Invalid"/>.</summary>
    public IReadOnlyList<EstimateError> Errors { get; }

    public static CreateEstimateResult Created(EstimateDetails estimate) => new(CreateEstimateStatus.Created, estimate, []);

    public static CreateEstimateResult Invalid(IReadOnlyList<EstimateError> errors) => new(CreateEstimateStatus.Invalid, null, errors);

    public static CreateEstimateResult NotFound() => new(CreateEstimateStatus.NotFound, null, []);

    public static CreateEstimateResult AlreadyExists() => new(CreateEstimateStatus.AlreadyExists, null, []);

    public static CreateEstimateResult ChangedElsewhere() => new(CreateEstimateStatus.ChangedElsewhere, null, []);
}

public enum CreateEstimateStatus
{
    Created,

    Invalid,

    NotFound,

    AlreadyExists,

    ChangedElsewhere,
}