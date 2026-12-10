namespace ServiceProvider.Application.Estimates;

/// <summary>
/// The Estimate error codes the Api publishes (Story 4.1, Design Note 4.1-T1, section 2; the item count from Design Note
/// 4.2-T1). The codes of the Line item fields are <see cref="EstimateItemErrorCodes"/>.
/// </summary>
public static class EstimateErrorCodes
{
    public const string ItemsRequired = "estimate.items_required";

    /// <summary>More than <see cref="Domain.Estimates.EstimateRules.MaxItems"/> Line items, on <c>items</c>.</summary>
    public const string TooManyItems = "estimate.too_many_items";

    /// <summary>A Taxable Line item and a tax rate of 0 (not set up, or 0%), on <c>items</c> (Design Note 4.3-T1).</summary>
    public const string TaxRateRequired = "estimate.tax_rate_required";

    public const string AlreadyExists = "estimate.already_exists";

    /// <summary>An edit or a delete of an Estimate that is not a Draft, on <c>id</c> (Design Note 4.4-T1).</summary>
    public const string NotDraft = "estimate.not_draft";

    /// <summary>A revise of an Estimate that is not Not approved (a Draft, Approved or Canceled), on <c>id</c> (Design Note 4.11-T1).</summary>
    public const string NotRevisable = "estimate.not_revisable";

    /// <summary>An edit, a delete or a revise of an Estimate whose Job has an Invoice, on <c>id</c>; checked after the status (Design Note 5.1-T1).</summary>
    public const string Invoiced = "estimate.invoiced";

    /// <summary>The Customer's link does not work: an unknown or badly shaped token, a deleted Estimate, or a Draft whose link has expired (404, Design Note 4.7-T1). One code, so the three cannot be told apart.</summary>
    public const string LinkExpired = "estimate.link_expired";

    /// <summary>The Customer's link opens a Canceled Estimate (410, Design Note 4.7-T1).</summary>
    public const string Canceled = "estimate.canceled";

    /// <summary>The Customer's link answers an Estimate that is already Approved or Not approved (409, with the saved answer; Design Note 4.8-T1).</summary>
    public const string AlreadyAnswered = "estimate.already_answered";

    /// <summary>A rejection with an empty comment or one of spaces only, on <c>comment</c> (Design Note 4.8-T1).</summary>
    public const string CommentRequired = "estimate.comment_required";

    /// <summary>A rejection with a comment over <see cref="Domain.Estimates.EstimateRules.CommentMaxLength"/> characters after trimming, on <c>comment</c> (Design Note 4.8-T1).</summary>
    public const string CommentTooLong = "estimate.comment_too_long";
}