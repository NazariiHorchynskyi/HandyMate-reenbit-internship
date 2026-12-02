using ServiceProvider.Application.Estimates;
using ServiceProvider.Domain.CatalogItems;

namespace ServiceProvider.Application.Tests.Estimates;

/// <summary>The field errors of a new Estimate's Line items (Story 4.1, Design Note 4.1-T1, section 2).</summary>
public sealed class EstimateValidatorTests
{
    private static readonly EstimateItemInput Valid = new("Valve", 45m, CatalogItemType.Material, true, 2);

    [Fact]
    public void A_valid_list_has_no_errors()
    {
        Assert.Empty(EstimateValidator.ValidateItems([Valid, Valid with { UnitPrice = 0m, Taxable = false, Quantity = 1 }]));
    }

    [Fact]
    public void No_items_is_items_required_on_items()
    {
        Assert.Equal([new EstimateError(EstimateErrorCodes.ItemsRequired, "items")], EstimateValidator.ValidateItems(null));
        Assert.Equal([new EstimateError(EstimateErrorCodes.ItemsRequired, "items")], EstimateValidator.ValidateItems([]));
    }

    [Fact]
    public void Twenty_valid_items_have_no_errors()
    {
        Assert.Empty(EstimateValidator.ValidateItems([.. Enumerable.Repeat(Valid, 20)]));
    }

    [Fact]
    public void More_than_20_items_is_only_too_many_items_on_items_and_the_item_fields_are_not_checked()
    {
        IReadOnlyList<EstimateItemInput?> items = [Valid with { Name = null, Quantity = 0 }, null, .. Enumerable.Repeat(Valid, 19)];

        Assert.Equal(21, items.Count);
        Assert.Equal([new EstimateError(EstimateErrorCodes.TooManyItems, "items")], EstimateValidator.ValidateItems(items));
    }

    [Theory]
    [InlineData(null, EstimateItemErrorCodes.NameRequired)]
    [InlineData("", EstimateItemErrorCodes.NameRequired)]
    [InlineData("   ", EstimateItemErrorCodes.NameRequired)]
    [InlineData("Line\nbreak", EstimateItemErrorCodes.NameInvalid)]
    public void A_bad_name_is_required_or_invalid_on_items_i_name(string? name, string code)
    {
        var errors = EstimateValidator.ValidateItems([Valid, Valid with { Name = name }]);

        Assert.Equal([new EstimateError(code, "items[1].name")], errors);
    }

    [Fact]
    public void A_name_is_too_long_after_trimming_over_100_characters()
    {
        Assert.Empty(EstimateValidator.ValidateItems([Valid with { Name = "  " + new string('a', 100) + "  " }]));
        Assert.Equal(
            [new EstimateError(EstimateItemErrorCodes.NameTooLong, "items[0].name")],
            EstimateValidator.ValidateItems([Valid with { Name = new string('a', 101) }]));
    }

    [Theory]
    [InlineData("-0.01")]
    [InlineData("1000000")]
    [InlineData("0.001")]
    [InlineData("12.345")]
    public void A_price_out_of_range_or_with_3_decimals_is_out_of_range_on_items_i_unitPrice(string price)
    {
        var errors = EstimateValidator.ValidateItems([Valid with { UnitPrice = decimal.Parse(price, System.Globalization.CultureInfo.InvariantCulture) }]);

        Assert.Equal([new EstimateError(EstimateItemErrorCodes.PriceOutOfRange, "items[0].unitPrice")], errors);
    }

    [Fact]
    public void A_missing_price_is_required_and_the_limits_are_allowed()
    {
        Assert.Equal(
            [new EstimateError(EstimateItemErrorCodes.PriceRequired, "items[0].unitPrice")],
            EstimateValidator.ValidateItems([Valid with { UnitPrice = null }]));
        Assert.Empty(EstimateValidator.ValidateItems([Valid with { UnitPrice = 0m }, Valid with { UnitPrice = 999_999.99m }]));
    }

    [Fact]
    public void A_missing_or_unknown_type_is_type_required_and_a_missing_tax_flag_is_taxable_required()
    {
        Assert.Equal(
            [new EstimateError(EstimateItemErrorCodes.TypeRequired, "items[0].type")],
            EstimateValidator.ValidateItems([Valid with { Type = null }]));
        Assert.Equal(
            [new EstimateError(EstimateItemErrorCodes.TypeRequired, "items[0].type")],
            EstimateValidator.ValidateItems([Valid with { Type = (CatalogItemType)99 }]));
        Assert.Equal(
            [new EstimateError(EstimateItemErrorCodes.TaxableRequired, "items[0].taxable")],
            EstimateValidator.ValidateItems([Valid with { Taxable = null }]));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    [InlineData(1000)]
    [InlineData(int.MaxValue)]
    public void A_quantity_out_of_1_to_999_is_out_of_range_and_a_missing_one_is_required(int quantity)
    {
        Assert.Equal(
            [new EstimateError(EstimateItemErrorCodes.QuantityOutOfRange, "items[0].quantity")],
            EstimateValidator.ValidateItems([Valid with { Quantity = quantity }]));
        Assert.Equal(
            [new EstimateError(EstimateItemErrorCodes.QuantityRequired, "items[0].quantity")],
            EstimateValidator.ValidateItems([Valid with { Quantity = null }]));
    }

    [Fact]
    public void A_quantity_of_1_and_of_999_is_allowed()
    {
        Assert.Empty(EstimateValidator.ValidateItems([Valid with { Quantity = 1 }, Valid with { Quantity = 999 }]));
    }

    [Fact]
    public void A_null_item_has_every_field_missing_at_its_index()
    {
        var errors = EstimateValidator.ValidateItems([Valid, null]);

        Assert.Equal(
            [
                ("items[1].name", EstimateItemErrorCodes.NameRequired),
                ("items[1].unitPrice", EstimateItemErrorCodes.PriceRequired),
                ("items[1].type", EstimateItemErrorCodes.TypeRequired),
                ("items[1].taxable", EstimateItemErrorCodes.TaxableRequired),
                ("items[1].quantity", EstimateItemErrorCodes.QuantityRequired),
            ],
            errors.Select(error => (error.Field, error.Code)));
    }

    [Fact]
    public void Errors_of_several_items_come_in_the_order_of_the_list()
    {
        var errors = EstimateValidator.ValidateItems([Valid with { Quantity = 0 }, Valid, Valid with { Name = null }]);

        Assert.Equal(["items[0].quantity", "items[2].name"], errors.Select(error => error.Field));
    }

    [Fact]
    public void The_item_codes_have_the_published_strings()
    {
        Assert.Equal("estimate.items_required", EstimateErrorCodes.ItemsRequired);
        Assert.Equal("estimate.too_many_items", EstimateErrorCodes.TooManyItems);
        Assert.Equal("estimate.already_exists", EstimateErrorCodes.AlreadyExists);
        Assert.Equal("estimate.item_name_required", EstimateItemErrorCodes.NameRequired);
        Assert.Equal("estimate.item_name_too_long", EstimateItemErrorCodes.NameTooLong);
        Assert.Equal("estimate.item_name_invalid", EstimateItemErrorCodes.NameInvalid);
        Assert.Equal("estimate.item_price_required", EstimateItemErrorCodes.PriceRequired);
        Assert.Equal("estimate.item_price_out_of_range", EstimateItemErrorCodes.PriceOutOfRange);
        Assert.Equal("estimate.item_type_required", EstimateItemErrorCodes.TypeRequired);
        Assert.Equal("estimate.item_taxable_required", EstimateItemErrorCodes.TaxableRequired);
        Assert.Equal("estimate.item_quantity_required", EstimateItemErrorCodes.QuantityRequired);
        Assert.Equal("estimate.item_quantity_out_of_range", EstimateItemErrorCodes.QuantityOutOfRange);
    }

    [Fact]
    public void A_Taxable_item_with_a_tax_rate_of_0_is_tax_rate_required_on_items()
    {
        Assert.Equal(
            [new EstimateError(EstimateErrorCodes.TaxRateRequired, "items")],
            EstimateValidator.ValidateTaxRate([Valid with { Taxable = false }, Valid], 0m));
        Assert.Equal(
            [new EstimateError(EstimateErrorCodes.TaxRateRequired, "items")],
            EstimateValidator.ValidateTaxRate([Valid, Valid], 0m));
    }

    [Fact]
    public void A_Taxable_item_priced_0_with_a_tax_rate_of_0_is_tax_rate_required_too()
    {
        Assert.Equal(
            [new EstimateError(EstimateErrorCodes.TaxRateRequired, "items")],
            EstimateValidator.ValidateTaxRate([Valid with { UnitPrice = 0m }], 0m));
    }

    [Fact]
    public void A_null_item_is_not_Taxable_and_does_not_throw()
    {
        Assert.Empty(EstimateValidator.ValidateTaxRate([null, Valid with { Taxable = false }], 0m));
        Assert.Equal(
            [new EstimateError(EstimateErrorCodes.TaxRateRequired, "items")],
            EstimateValidator.ValidateTaxRate([null, Valid], 0m));
    }

    [Fact]
    public void A_tax_rate_above_0_or_no_Taxable_item_has_no_tax_error()
    {
        Assert.Empty(EstimateValidator.ValidateTaxRate([Valid], 8.875m));
        Assert.Empty(EstimateValidator.ValidateTaxRate([Valid], 0.001m));
        Assert.Empty(EstimateValidator.ValidateTaxRate([Valid with { Taxable = false }], 0m));
        Assert.Empty(EstimateValidator.ValidateTaxRate([Valid with { Taxable = false }], 5m));
    }

    [Fact]
    public void The_tax_rate_required_code_is_estimate_tax_rate_required()
    {
        Assert.Equal("estimate.tax_rate_required", EstimateErrorCodes.TaxRateRequired);
    }
}