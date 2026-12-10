namespace ServiceProvider.Application.Estimates;

/// <summary>
/// The field codes of one Line item, each on <c>items[i].field</c> (Design Note 4.1-T1, section 2), published in the Api's
/// <c>ErrorCodes</c> with their texts since Design Note 4.2-T1.
/// </summary>
public static class EstimateItemErrorCodes
{
    public const string NameRequired = "estimate.item_name_required";

    public const string NameTooLong = "estimate.item_name_too_long";

    public const string NameInvalid = "estimate.item_name_invalid";

    public const string PriceRequired = "estimate.item_price_required";

    public const string PriceOutOfRange = "estimate.item_price_out_of_range";

    public const string TypeRequired = "estimate.item_type_required";

    public const string TaxableRequired = "estimate.item_taxable_required";

    public const string QuantityRequired = "estimate.item_quantity_required";

    public const string QuantityOutOfRange = "estimate.item_quantity_out_of_range";
}