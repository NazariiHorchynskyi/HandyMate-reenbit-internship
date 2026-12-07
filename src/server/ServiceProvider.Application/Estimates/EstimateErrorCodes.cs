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

    /// <summary>The Customer's link does not work: an unknown or badly shaped token, a deleted Estimate, or a Draft whose link has expired (404, Design Note 4.7-T1). One code, so the three cannot be told apart.</summary>
    public const string LinkExpired = "estimate.link_expired";

    /// <summary>The Customer's link opens a Canceled Estimate (410, Design Note 4.7-T1).</summary>
    public const string Canceled = "estimate.canceled";
}