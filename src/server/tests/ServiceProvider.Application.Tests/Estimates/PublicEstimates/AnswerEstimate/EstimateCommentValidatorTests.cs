using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Estimates.PublicEstimates.AnswerEstimate;

namespace ServiceProvider.Application.Tests.Estimates.PublicEstimates.AnswerEstimate;

/// <summary>The comment of a rejection (Design Note 4.8-T1): required, up to 1,000 characters after trimming, line breaks allowed.</summary>
public sealed class EstimateCommentValidatorTests
{
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("\n\n")]
    [InlineData(" \t\r\n ")]
    public void A_blank_comment_is_comment_required(string? comment)
    {
        Assert.Equal([new EstimateError(EstimateErrorCodes.CommentRequired, "comment")], EstimateCommentValidator.Validate(comment));
    }

    [Theory]
    [InlineData(1001, "")]
    [InlineData(2000, "")]
    [InlineData(1001, "  ")]
    public void A_comment_over_1000_characters_after_trimming_is_comment_too_long(int length, string around)
    {
        Assert.Equal(
            [new EstimateError(EstimateErrorCodes.CommentTooLong, "comment")],
            EstimateCommentValidator.Validate(around + new string('a', length) + around));
    }

    [Theory]
    [InlineData("a")]
    [InlineData("Can you do $150?")]
    [InlineData("Line one\nLine two\r\nLine three")]
    [InlineData("<b>Hi</b>")]
    public void A_comment_with_text_is_valid(string comment)
    {
        Assert.Empty(EstimateCommentValidator.Validate(comment));
    }

    [Fact]
    public void Exactly_1000_characters_is_valid_also_with_spaces_around()
    {
        Assert.Empty(EstimateCommentValidator.Validate(new string('a', 1000)));
        Assert.Empty(EstimateCommentValidator.Validate("  \n" + new string('a', 1000) + "\n  "));
    }
}