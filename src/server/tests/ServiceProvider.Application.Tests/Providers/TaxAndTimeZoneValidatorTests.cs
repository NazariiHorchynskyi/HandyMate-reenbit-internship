using ServiceProvider.Application.Providers;

namespace ServiceProvider.Application.Tests.Providers;

public sealed class TaxAndTimeZoneValidatorTests
{
    private const string Zone = "America/Chicago";

    [Theory]
    [InlineData("Sales tax", "8.875", Zone)]
    [InlineData("  Sales   tax ", "8.8750", " America/New_York ")]
    [InlineData("State & local (WA)", "100", "Pacific/Honolulu")]
    [InlineData(null, "0", Zone)]
    [InlineData("Tax 2 #", "0", Zone)]
    public void Valid_input_has_no_errors(string? taxName, string taxRate, string timeZoneId)
    {
        Assert.Empty(TaxAndTimeZoneValidator.Validate(taxName, Rate(taxRate), timeZoneId));
    }

    [Fact]
    public void A_missing_rate_is_tax_rate_required()
    {
        var error = Assert.Single(TaxAndTimeZoneValidator.Validate("Sales tax", null, Zone));

        Assert.Equal(new ProfileError(ProfileErrorCodes.TaxRateRequired, "taxRate"), error);
    }

    [Theory]
    [InlineData("-0.001")]
    [InlineData("100.001")]
    [InlineData("101")]
    [InlineData("8.8751")]
    public void A_rate_out_of_range_or_with_more_than_3_decimal_places_is_tax_rate_invalid(string taxRate)
    {
        var error = Assert.Single(TaxAndTimeZoneValidator.Validate("Sales tax", Rate(taxRate), Zone));

        Assert.Equal(new ProfileError(ProfileErrorCodes.TaxRateInvalid, "taxRate"), error);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void A_rate_above_0_without_a_name_is_tax_name_required(string? taxName)
    {
        var error = Assert.Single(TaxAndTimeZoneValidator.Validate(taxName, 5m, Zone));

        Assert.Equal(new ProfileError(ProfileErrorCodes.TaxNameRequired, "taxName"), error);
    }

    [Fact]
    public void A_name_of_30_characters_after_cleanup_is_accepted_and_31_is_too_long()
    {
        Assert.Empty(TaxAndTimeZoneValidator.Validate($"  {new string('a', 30)}  ", 5m, Zone));

        var error = Assert.Single(TaxAndTimeZoneValidator.Validate(new string('a', 31), 5m, Zone));
        Assert.Equal(new ProfileError(ProfileErrorCodes.TooLong, "taxName"), error);
    }

    [Theory]
    [InlineData("Tax 2")]
    [InlineData("Tax #")]
    [InlineData("Impôt")]
    [InlineData("Tax \"A\"")]
    public void A_name_with_a_character_that_is_not_allowed_is_tax_name_invalid(string taxName)
    {
        var error = Assert.Single(TaxAndTimeZoneValidator.Validate(taxName, 5m, Zone));

        Assert.Equal(new ProfileError(ProfileErrorCodes.TaxNameInvalid, "taxName"), error);
    }

    [Fact]
    public void A_name_that_breaks_both_rules_gets_both_errors()
    {
        var errors = TaxAndTimeZoneValidator.Validate(new string('a', 30) + "1", 5m, Zone);

        Assert.Equal(
            [
                new ProfileError(ProfileErrorCodes.TooLong, "taxName"),
                new ProfileError(ProfileErrorCodes.TaxNameInvalid, "taxName"),
            ],
            errors);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("Europe/Kyiv")]
    [InlineData("america/chicago")]
    public void A_zone_that_is_missing_or_matches_no_US_zone_is_time_zone_invalid(string? timeZoneId)
    {
        var error = Assert.Single(TaxAndTimeZoneValidator.Validate("Sales tax", 5m, timeZoneId));

        Assert.Equal(new ProfileError(ProfileErrorCodes.TimeZoneInvalid, "timeZoneId"), error);
    }

    [Fact]
    public void Another_name_of_a_US_zone_is_valid()
    {
        Assert.Empty(TaxAndTimeZoneValidator.Validate("Sales tax", 5m, "America/Detroit"));
    }

    [Theory]
    [InlineData("101")]
    [InlineData("8.8751")]
    public void Every_field_error_comes_at_once(string taxRate)
    {
        var errors = TaxAndTimeZoneValidator.Validate("Tax 2", Rate(taxRate), "Europe/Kyiv");

        Assert.Equal(
            [
                new ProfileError(ProfileErrorCodes.TaxNameInvalid, "taxName"),
                new ProfileError(ProfileErrorCodes.TaxRateInvalid, "taxRate"),
                new ProfileError(ProfileErrorCodes.TimeZoneInvalid, "timeZoneId"),
            ],
            errors);
    }

    private static decimal Rate(string value) => decimal.Parse(value, System.Globalization.CultureInfo.InvariantCulture);
}