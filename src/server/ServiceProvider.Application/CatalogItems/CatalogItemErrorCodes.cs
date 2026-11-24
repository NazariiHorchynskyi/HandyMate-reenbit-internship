namespace ServiceProvider.Application.CatalogItems;

/// <summary>
/// Stable error codes of a catalog item (Story 2.4, Design Note 2.4-T1a/T1b), one per rule. They are a public contract:
/// the frontend maps each code to text, so a code is never renamed.
/// </summary>
/// <remarks>Application handlers return these codes; the Api's ErrorCodes references them, so each string is defined once.</remarks>
public static class CatalogItemErrorCodes
{
    /// <summary>No Item name, or spaces only (field <c>name</c>).</summary>
    public const string NameRequired = "catalog_item.name_required";

    /// <summary>The Item name is over 100 characters after trimming (field <c>name</c>).</summary>
    public const string NameTooLong = "catalog_item.name_too_long";

    /// <summary>The Item name has a line break (field <c>name</c>).</summary>
    public const string NameInvalid = "catalog_item.name_invalid";

    /// <summary>No Unit price (field <c>unitPrice</c>).</summary>
    public const string PriceRequired = "catalog_item.price_required";

    /// <summary>A Unit price below 0, above 999,999.99 or with more than 2 decimal places (field <c>unitPrice</c>).</summary>
    public const string PriceOutOfRange = "catalog_item.price_out_of_range";

    /// <summary>No Type: Service or Material (field <c>type</c>).</summary>
    public const string TypeRequired = "catalog_item.type_required";

    /// <summary>No Tax status: Taxable or Not taxable (field <c>taxStatus</c>).</summary>
    public const string TaxStatusRequired = "catalog_item.tax_status_required";
}