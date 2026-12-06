using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Application.Estimates.PublicEstimates.AnswerEstimate;

/// <summary>The comment of a rejection (Design Note 4.8-T1): required, up to 1,000 characters after trimming, line breaks allowed.</summary>
public static class EstimateCommentValidator
{
    /// <summary>The field the errors are on.</summary>
    public const string CommentField = "comment";

    /// <summary>No errors, or one: <c>estimate.comment_required</c> or <c>estimate.comment_too_long</c> on <see cref="CommentField"/>.</summary>
    public static IReadOnlyList<EstimateError> Validate(string? comment)
    {
        var clean = EstimateRules.CleanComment(comment);
        if (clean is null)
        {
            return [new EstimateError(EstimateErrorCodes.CommentRequired, CommentField)];
        }

        return clean.Length > EstimateRules.CommentMaxLength
            ? [new EstimateError(EstimateErrorCodes.CommentTooLong, CommentField)]
            : [];
    }
}