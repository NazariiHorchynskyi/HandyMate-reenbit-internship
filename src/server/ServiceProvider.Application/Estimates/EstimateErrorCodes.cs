namespace ServiceProvider.Application.Estimates;

/// <summary>
/// The Estimate error codes the Api publishes (Story 4.1, Design Note 4.1-T1, section 2). The codes of the Line item fields
/// are <see cref="EstimateItemErrorCodes"/>: their texts belong to the form (4.1-T2 and 4.2), so they are not published yet.
/// </summary>
public static class EstimateErrorCodes
{
    public const string ItemsRequired = "estimate.items_required";

    public const string TooManyItems = "estimate.too_many_items";

    public const string AlreadyExists = "estimate.already_exists";
}