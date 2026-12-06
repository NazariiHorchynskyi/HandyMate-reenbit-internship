namespace ServiceProvider.Application.Estimates.PublicEstimates.AnswerEstimate;

/// <summary>The comment of a rejection (Design Note 4.8-T1): required, up to 1,000 characters after trimming, line breaks allowed.</summary>
public static class EstimateCommentValidator
{
    /// <summary>The field the errors are on.</summary>
    public const string CommentField = "comment";

    /// <summary>No errors, or one: <c>estimate.comment_required</c> or <c>estimate.comment_too_long</c> on <see cref="CommentField"/>.</summary>
    // Stub (4.8-T1, commit A): built in commit B.
    public static IReadOnlyList<EstimateError> Validate(string? comment) => throw new NotImplementedException();
}