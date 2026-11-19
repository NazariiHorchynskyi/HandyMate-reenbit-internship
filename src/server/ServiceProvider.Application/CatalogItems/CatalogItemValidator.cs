using ServiceProvider.Domain.CatalogItems;

namespace ServiceProvider.Application.CatalogItems;

/// <summary>
/// Checks a catalog item before anything is loaded and returns every field error at once (Design Note 2.4-T1a/T1b). The
/// rules themselves are in <see cref="CatalogItemRules"/>. Each field gets at most one error; an enum value that is not
/// defined counts as missing.
/// </summary>
/// <remarks>Stub (2.4-T1a): <see cref="Validate"/> is implemented in 2.4-T1b.</remarks>
public static class CatalogItemValidator
{
    public const string NameField = "name";
    public const string UnitPriceField = "unitPrice";
    public const string TypeField = "type";
    public const string TaxStatusField = "taxStatus";

    public static IReadOnlyList<CatalogItemError> Validate(CatalogItemInput item) => throw new NotImplementedException();
}