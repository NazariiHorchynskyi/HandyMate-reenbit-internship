using ServiceProvider.Application.Jobs;
using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Application.Estimates;

/// <summary>
/// The field errors of a new or edited Estimate's Line items, found before anything is saved (Design Note 4.1-T1, section 2, and
/// 4.2-T1): no item is <c>estimate.items_required</c> and more than <see cref="EstimateRules.MaxItems"/> is
/// <c>estimate.too_many_items</c>, both on <c>items</c> and alone; otherwise every bad field of every item is reported at
/// once, each on <c>items[i].field</c>.
/// </summary>
public static class LineItemValidator
{
    public const string JobIdField = "jobId";
    public const string ItemsField = "items";
    public const string NameField = "name";
    public const string UnitPriceField = "unitPrice";
    public const string TypeField = "type";
    public const string TaxableField = "taxable";
    public const string QuantityField = "quantity";

    public static IReadOnlyList<EstimateError> ValidateItems(IReadOnlyList<EstimateItemInput?>? items)
    {
        List<EstimateError> errors = [];

        if (items is null || items.Count == 0)
        {
            errors.Add(new EstimateError(EstimateErrorCodes.ItemsRequired, ItemsField));
            return errors;
        }

        // The item fields are not checked, so a list of any length gives this one error.
        if (items.Count > EstimateRules.MaxItems)
        {
            errors.Add(new EstimateError(EstimateErrorCodes.TooManyItems, ItemsField));
            return errors;
        }

        for (var index = 0; index < items.Count; index++)
        {
            ValidateItem(items[index], $"{ItemsField}[{index}]", errors);
        }

        return errors;
    }

    /// <summary>A Taxable item and a tax rate of 0 (not set up, or 0%) is <c>estimate.tax_rate_required</c> on <c>items</c>. Checked only when the item fields are valid.</summary>
    public static IReadOnlyList<EstimateError> ValidateTaxRate(IReadOnlyList<EstimateItemInput?> items, decimal taxRate)
    {
        ArgumentNullException.ThrowIfNull(items);

        // A null element has no tax flag: Validate has already reported it, so here it is simply not Taxable.
        return EstimateRules.IsTaxRateMissing(items.Any(item => item is { Taxable: true }), taxRate)
            ? [new EstimateError(EstimateErrorCodes.TaxRateRequired, ItemsField)]
            : [];
    }

    private static void ValidateItem(EstimateItemInput? item, string prefix, List<EstimateError> errors)
    {
        if (OneLineTextValidator.Error(
                item?.Name,
                CatalogItemRules.NameMaxLength,
                EstimateItemErrorCodes.NameRequired,
                EstimateItemErrorCodes.NameInvalid,
                EstimateItemErrorCodes.NameTooLong) is { } nameError)
        {
            errors.Add(new EstimateError(nameError, $"{prefix}.{NameField}"));
        }

        if (item?.UnitPrice is not { } unitPrice)
        {
            errors.Add(new EstimateError(EstimateItemErrorCodes.PriceRequired, $"{prefix}.{UnitPriceField}"));
        }
        else if (!CatalogItemRules.IsValidUnitPrice(unitPrice))
        {
            errors.Add(new EstimateError(EstimateItemErrorCodes.PriceOutOfRange, $"{prefix}.{UnitPriceField}"));
        }

        if (item?.Type is not { } type || !Enum.IsDefined(type))
        {
            errors.Add(new EstimateError(EstimateItemErrorCodes.TypeRequired, $"{prefix}.{TypeField}"));
        }

        if (item?.Taxable is null)
        {
            errors.Add(new EstimateError(EstimateItemErrorCodes.TaxableRequired, $"{prefix}.{TaxableField}"));
        }

        if (item?.Quantity is not { } quantity)
        {
            errors.Add(new EstimateError(EstimateItemErrorCodes.QuantityRequired, $"{prefix}.{QuantityField}"));
        }
        else if (!EstimateRules.IsValidQuantity(quantity))
        {
            errors.Add(new EstimateError(EstimateItemErrorCodes.QuantityOutOfRange, $"{prefix}.{QuantityField}"));
        }
    }
}