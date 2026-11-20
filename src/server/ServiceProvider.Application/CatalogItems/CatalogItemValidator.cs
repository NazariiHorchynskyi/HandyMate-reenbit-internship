using ServiceProvider.Domain.CatalogItems;

namespace ServiceProvider.Application.CatalogItems;

/// <summary>
/// Checks a catalog item before anything is loaded and returns every field error at once (Design Note 2.4-T1a/T1b). The
/// rules themselves are in <see cref="CatalogItemRules"/>. Each field gets at most one error; an enum value that is not
/// defined counts as missing.
/// </summary>
public static class CatalogItemValidator
{
    public const string NameField = "name";
    public const string UnitPriceField = "unitPrice";
    public const string TypeField = "type";
    public const string TaxStatusField = "taxStatus";

    public static IReadOnlyList<CatalogItemError> Validate(CatalogItemInput item)
    {
        ArgumentNullException.ThrowIfNull(item);

        List<CatalogItemError> errors = [];

        if (NameError(item.Name) is { } nameError)
        {
            errors.Add(new CatalogItemError(nameError, NameField));
        }

        if (UnitPriceError(item.UnitPrice) is { } priceError)
        {
            errors.Add(new CatalogItemError(priceError, UnitPriceField));
        }

        if (item.Type is not { } type || !Enum.IsDefined(type))
        {
            errors.Add(new CatalogItemError(CatalogItemErrorCodes.TypeRequired, TypeField));
        }

        if (item.TaxStatus is not { } taxStatus || !Enum.IsDefined(taxStatus))
        {
            errors.Add(new CatalogItemError(CatalogItemErrorCodes.TaxStatusRequired, TaxStatusField));
        }

        return errors;
    }

    private static string? NameError(string? name)
    {
        var cleaned = CatalogItemRules.CleanName(name);

        if (cleaned is null)
        {
            return CatalogItemErrorCodes.NameRequired;
        }

        if (!CatalogItemRules.IsSingleLine(cleaned))
        {
            return CatalogItemErrorCodes.NameInvalid;
        }

        return cleaned.Length > CatalogItemRules.NameMaxLength ? CatalogItemErrorCodes.NameTooLong : null;
    }

    private static string? UnitPriceError(decimal? unitPrice)
    {
        if (unitPrice is not { } value)
        {
            return CatalogItemErrorCodes.PriceRequired;
        }

        return CatalogItemRules.IsValidUnitPrice(value) ? null : CatalogItemErrorCodes.PriceOutOfRange;
    }
}