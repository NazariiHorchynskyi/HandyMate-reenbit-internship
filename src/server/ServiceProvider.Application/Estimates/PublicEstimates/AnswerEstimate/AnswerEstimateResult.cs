namespace ServiceProvider.Application.Estimates.PublicEstimates.AnswerEstimate;

/// <summary>
/// Outcome of the Customer's answer (Design Note 4.8-T1, section 2): the view read back, or why nothing was saved. Expected
/// outcomes, not exceptions; the Api maps each one to a response.
/// </summary>
public sealed class AnswerEstimateResult
{
    private AnswerEstimateResult(AnswerEstimateOutcome outcome, PublicEstimateView? view, PublicEstimateAnswer? answer, IReadOnlyList<EstimateError> errors)
    {
        Outcome = outcome;
        View = view;
        Answer = answer;
        Errors = errors;
    }

    public AnswerEstimateOutcome Outcome { get; }

    /// <summary>The Customer's view read back after the save; set only when <see cref="Outcome"/> is <see cref="AnswerEstimateOutcome.Answered"/>.</summary>
    public PublicEstimateView? View { get; }

    /// <summary>The answer saved; set only when <see cref="Outcome"/> is <see cref="AnswerEstimateOutcome.AlreadyAnswered"/>.</summary>
    public PublicEstimateAnswer? Answer { get; }

    /// <summary>The comment errors; set only when <see cref="Outcome"/> is <see cref="AnswerEstimateOutcome.Invalid"/>.</summary>
    public IReadOnlyList<EstimateError> Errors { get; }

    public static AnswerEstimateResult Answered(PublicEstimateView view) => new(AnswerEstimateOutcome.Answered, view, null, []);

    public static AnswerEstimateResult LinkExpired() => new(AnswerEstimateOutcome.LinkExpired, null, null, []);

    public static AnswerEstimateResult Canceled() => new(AnswerEstimateOutcome.Canceled, null, null, []);

    public static AnswerEstimateResult AlreadyAnswered(PublicEstimateAnswer answer) => new(AnswerEstimateOutcome.AlreadyAnswered, null, answer, []);

    public static AnswerEstimateResult ChangedElsewhere() => new(AnswerEstimateOutcome.ChangedElsewhere, null, null, []);

    public static AnswerEstimateResult Invalid(IReadOnlyList<EstimateError> errors) => new(AnswerEstimateOutcome.Invalid, null, null, errors);
}

/// <summary>How the Customer's answer ended.</summary>
public enum AnswerEstimateOutcome
{
    /// <summary>Saved with its event: 200 with the view.</summary>
    Answered,

    /// <summary>An unknown or badly shaped token, a deleted Estimate, or a Draft whose link does not work, also when found so after a lost save: 404, as the read.</summary>
    LinkExpired,

    /// <summary>The Estimate is Canceled: 410, as the read.</summary>
    Canceled,

    /// <summary>The Estimate is already Approved or Not approved, or this answer was saved and its read-back found nothing: 409 with the saved answer.</summary>
    AlreadyAnswered,

    /// <summary>The version is older than the Estimate's, or another save changed it and it is a Draft whose link works: 409.</summary>
    ChangedElsewhere,

    /// <summary>A rejection's comment is missing or too long: 400 with the error on <c>comment</c>.</summary>
    Invalid,
}

/// <summary>The Customer's saved answer: <c>ApprovedOn</c>, or <c>NotApprovedOn</c> with the comment.</summary>
public sealed record PublicEstimateAnswer(DateOnly? ApprovedOn, DateOnly? NotApprovedOn, string? CustomerComment);