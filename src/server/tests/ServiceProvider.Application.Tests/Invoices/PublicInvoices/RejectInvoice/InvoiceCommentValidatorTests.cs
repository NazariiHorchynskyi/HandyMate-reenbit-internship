using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Invoices.PublicInvoices.RejectInvoice;

namespace ServiceProvider.Application.Tests.Invoices.PublicInvoices.RejectInvoice;

/// <summary>The comment of a rejection (Design Note 5.10/5.11-T1, decision 2): required, up to 1,000 characters after trimming, line breaks allowed; the Invoice's own codes.</summary>
public sealed class InvoiceCommentValidatorTests
{
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("\n\n")]
    [InlineData(" \t\r\n ")]
    public void A_blank_comment_is_comment_required(string? comment)
    {
        Assert.Equal([new InvoiceError(InvoiceErrorCodes.CommentRequired, "comment")], InvoiceCommentValidator.Validate(comment));
    }

    [Theory]
    [InlineData(1001, "")]
    [InlineData(2000, "")]
    [InlineData(1001, "  ")]
    public void A_comment_over_1000_characters_after_trimming_is_comment_too_long(int length, string around)
    {
        Assert.Equal(
            [new InvoiceError(InvoiceErrorCodes.CommentTooLong, "comment")],
            InvoiceCommentValidator.Validate(around + new string('a', length) + around));
    }

    [Theory]
    [InlineData("a")]
    [InlineData("Can you do $150?")]
    [InlineData("Line one\nLine two\r\nLine three")]
    [InlineData("<b>Hi</b>")]
    public void A_comment_with_text_is_valid(string comment)
    {
        Assert.Empty(InvoiceCommentValidator.Validate(comment));
    }

    [Fact]
    public void Exactly_1000_characters_is_valid_also_with_spaces_around()
    {
        Assert.Empty(InvoiceCommentValidator.Validate(new string('a', 1000)));
        Assert.Empty(InvoiceCommentValidator.Validate("  \n" + new string('a', 1000) + "\n  "));
    }

    [Fact]
    public void The_codes_are_the_published_strings_and_the_field_is_comment()
    {
        Assert.Equal(
            ("invoice.comment_required", "invoice.comment_too_long", "invoice.not_revisable", "comment"),
            (InvoiceErrorCodes.CommentRequired, InvoiceErrorCodes.CommentTooLong, InvoiceErrorCodes.NotRevisable, InvoiceCommentValidator.CommentField));
    }
}