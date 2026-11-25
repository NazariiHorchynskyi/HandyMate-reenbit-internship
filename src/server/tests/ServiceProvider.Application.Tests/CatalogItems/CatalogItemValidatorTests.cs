using ServiceProvider.Application.CatalogItems;
using ServiceProvider.Domain.CatalogItems;

namespace ServiceProvider.Application.Tests.CatalogItems;

/// <summary>The catalog item field rules, one error code per rule (Story 2.4, Design Note 2.4-T1a/T1b, section 4.2).</summary>
public sealed class CatalogItemValidatorTests
{
    // U+2028 (Unicode line separator): a line break that is neither CR nor LF.
    private const string LineSeparator = "\u2028";

    public static TheoryData<decimal> PricesInRange => [0m, 0.01m, 80.25m, 80.250m, 999_999.99m];

    public static TheoryData<decimal> PricesOutOfRange => [1_000_000.00m, -0.01m, 80.255m, 999_999.991m];

    public static TheoryData<CatalogItemType?> MissingTypes => [null, (CatalogItemType)99];

    public static TheoryData<TaxStatus?> MissingTaxStatuses => [null, (TaxStatus)99];

    [Fact]
    public void A_valid_item_has_no_errors()
    {
        Assert.Empty(CatalogItemValidator.Validate(Item()));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void No_name_is_name_required(string? name)
    {
        Assert.Equal(
            [new CatalogItemError(CatalogItemErrorCodes.NameRequired, "name")],
            CatalogItemValidator.Validate(Item() with { Name = name }));
    }

    [Fact]
    public void A_name_of_100_characters_is_valid_and_101_is_name_too_long()
    {
        Assert.Empty(CatalogItemValidator.Validate(Item() with { Name = new string('a', 100) }));
        Assert.Equal(
            [new CatalogItemError(CatalogItemErrorCodes.NameTooLong, "name")],
            CatalogItemValidator.Validate(Item() with { Name = new string('a', 101) }));
    }

    [Fact]
    public void Spaces_around_the_name_are_trimmed_before_the_length_is_counted()
    {
        Assert.Empty(CatalogItemValidator.Validate(Item() with { Name = "  " + new string('a', 100) + "  " }));
    }

    [Theory]
    [InlineData("AC\nrepair")]
    [InlineData("AC\r\nrepair")]
    [InlineData("AC" + LineSeparator + "repair")]
    public void A_line_break_is_name_invalid(string name)
    {
        Assert.Equal(
            [new CatalogItemError(CatalogItemErrorCodes.NameInvalid, "name")],
            CatalogItemValidator.Validate(Item() with { Name = name }));
    }

    [Theory]
    [InlineData("#2 filter")]
    [InlineData("3/4\" pipe")]
    [InlineData("Café cleaning")]
    [InlineData("Tile & grout (per sq ft)")]
    [InlineData("AC   repair")]
    public void Any_other_characters_are_valid(string name)
    {
        Assert.Empty(CatalogItemValidator.Validate(Item() with { Name = name }));
    }

    [Fact]
    public void No_price_is_price_required()
    {
        Assert.Equal(
            [new CatalogItemError(CatalogItemErrorCodes.PriceRequired, "unitPrice")],
            CatalogItemValidator.Validate(Item() with { UnitPrice = null }));
    }

    [Theory]
    [MemberData(nameof(PricesInRange))]
    public void A_price_from_0_to_999999_99_with_up_to_2_decimal_places_is_valid(decimal unitPrice)
    {
        Assert.Empty(CatalogItemValidator.Validate(Item() with { UnitPrice = unitPrice }));
    }

    [Theory]
    [MemberData(nameof(PricesOutOfRange))]
    public void A_price_above_the_limit_below_0_or_with_3_decimal_places_is_price_out_of_range(decimal unitPrice)
    {
        Assert.Equal(
            [new CatalogItemError(CatalogItemErrorCodes.PriceOutOfRange, "unitPrice")],
            CatalogItemValidator.Validate(Item() with { UnitPrice = unitPrice }));
    }

    [Theory]
    [MemberData(nameof(MissingTypes))]
    public void No_type_is_type_required(CatalogItemType? type)
    {
        Assert.Equal(
            [new CatalogItemError(CatalogItemErrorCodes.TypeRequired, "type")],
            CatalogItemValidator.Validate(Item() with { Type = type }));
    }

    [Theory]
    [MemberData(nameof(MissingTaxStatuses))]
    public void No_tax_status_is_tax_status_required(TaxStatus? taxStatus)
    {
        Assert.Equal(
            [new CatalogItemError(CatalogItemErrorCodes.TaxStatusRequired, "taxStatus")],
            CatalogItemValidator.Validate(Item() with { TaxStatus = taxStatus }));
    }

    [Fact]
    public void An_empty_item_has_every_required_error_at_once()
    {
        Assert.Equal(
            [
                new CatalogItemError(CatalogItemErrorCodes.NameRequired, "name"),
                new CatalogItemError(CatalogItemErrorCodes.PriceRequired, "unitPrice"),
                new CatalogItemError(CatalogItemErrorCodes.TypeRequired, "type"),
                new CatalogItemError(CatalogItemErrorCodes.TaxStatusRequired, "taxStatus"),
            ],
            CatalogItemValidator.Validate(new CatalogItemInput(null, null, null, null)));
    }

    private static CatalogItemInput Item() => new("AC repair", 150m, CatalogItemType.Service, TaxStatus.Taxable);
}