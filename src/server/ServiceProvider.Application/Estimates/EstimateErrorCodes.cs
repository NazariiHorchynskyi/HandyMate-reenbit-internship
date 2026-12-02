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

    public const string AlreadyExists = "estimate.already_exists";
}