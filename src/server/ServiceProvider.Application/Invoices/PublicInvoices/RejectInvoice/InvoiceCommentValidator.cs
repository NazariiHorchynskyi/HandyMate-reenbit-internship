using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Application.Invoices.PublicInvoices.RejectInvoice;

/// <summary>
/// The comment of a rejection (Design Note 5.10/5.11-T1, decision 2), the twin of <c>EstimateCommentValidator</c>: required, up to
/// 1,000 characters after trimming, line breaks allowed. It has the Invoice's own codes.
/// </summary>
public static class InvoiceCommentValidator
{
    /// <summary>The field the errors are on.</summary>
    public const string CommentField = "comment";

    /// <summary>No errors, or one: <c>invoice.comment_required</c> or <c>invoice.comment_too_long</c> on <see cref="CommentField"/>.</summary>
    public static IReadOnlyList<InvoiceError> Validate(string? comment)
    {
        var clean = DocumentRules.CleanComment(comment);
        if (clean is null)
        {
            return [new InvoiceError(InvoiceErrorCodes.CommentRequired, CommentField)];
        }

        return clean.Length > DocumentRules.CommentMaxLength
            ? [new InvoiceError(InvoiceErrorCodes.CommentTooLong, CommentField)]
            : [];
    }
}