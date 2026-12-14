namespace ServiceProvider.Application.Invoices;

/// <summary>
/// The Invoice error codes the Api publishes (Story 5.2, Design Note 5.2-T1; Story 5.3, Design Note 5.3-T1; Stories 5.7 and 5.8, Design Note 5.7/5.8-T1). The item errors of an Invoice keep the
/// <c>estimate.*</c> codes (decision D): one shared validator, one set of texts. A published code is never renamed.
/// </summary>
public static class InvoiceErrorCodes
{
    /// <summary>A new Invoice on a Job that has an Estimate of any status, on <c>jobId</c>.</summary>
    public const string EstimateExists = "invoice.estimate_exists";

    /// <summary>A new Invoice, or Add again, on a Job that already has an Invoice, or a second tap on the same Job (409).</summary>
    public const string AlreadyExists = "invoice.already_exists";

    /// <summary>Generate link (Design Note 5.3-T1), Edit or Delete (Design Note 5.7/5.8-T1) of an Invoice that is not Pending (Rejected, Paid or Canceled), on <c>id</c>.</summary>
    public const string NotPending = "invoice.not_pending";

    /// <summary>The Customer's link does not work: unknown token, deleted Invoice or an expired or missing link time on a Pending one (404, Story 5.9).</summary>
    public const string LinkExpired = "invoice.link_expired";

    /// <summary>The Customer's link opens a Canceled Invoice (410, Story 5.9).</summary>
    public const string Canceled = "invoice.canceled";

    /// <summary>The Customer already answered the Invoice (Paid or Rejected), so it can't be paid again (409, Story 5.9); the saved answer comes with it.</summary>
    public const string AlreadyAnswered = "invoice.already_answered";

    /// <summary>Add again of a Job's Invoice when the Job has no Estimate or its Estimate is not Approved, on <c>jobId</c> (Design Note 5.7/5.8-T1).</summary>
    public const string EstimateNotApproved = "invoice.estimate_not_approved";

    /// <summary>The Customer's rejection has no comment, or only spaces and line breaks, on <c>comment</c> (400, Story 5.10; the Estimate's twin is <c>estimate.comment_required</c>).</summary>
    public const string CommentRequired = "invoice.comment_required";

    /// <summary>The Customer's rejection comment is over 1,000 characters after trimming, or its body is over 16 KB, on <c>comment</c> (400, Story 5.10).</summary>
    public const string CommentTooLong = "invoice.comment_too_long";

    /// <summary>Revise of an Invoice that is not Rejected (Pending, Paid or Canceled), on <c>id</c> (400, Story 5.11).</summary>
    public const string NotRevisable = "invoice.not_revisable";
}