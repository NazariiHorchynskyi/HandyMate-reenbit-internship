using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Domain.Tests.Providers;

public sealed class TaxRulesTests
{
    [Theory]
    [InlineData("0")]
    [InlineData("0.001")]
    [InlineData("8.875")]
    [InlineData("8.8750")]
    [InlineData("8.5")]
    [InlineData("99.999")]
    [InlineData("100")]
    [InlineData("100.000")]
    public void IsValidRate_accepts_0_to_100_with_up_to_3_decimal_places(string rate)
    {
        Assert.True(TaxRules.IsValidRate(decimal.Parse(rate, System.Globalization.CultureInfo.InvariantCulture)));
    }

    [Theory]
    [InlineData("-0.001")]
    [InlineData("-1")]
    [InlineData("100.001")]
    [InlineData("101")]
    [InlineData("8.8751")]
    [InlineData("0.0001")]
    public void IsValidRate_refuses_a_rate_out_of_range_or_with_more_than_3_decimal_places(string rate)
    {
        Assert.False(TaxRules.IsValidRate(decimal.Parse(rate, System.Globalization.CultureInfo.InvariantCulture)));
    }

    [Theory]
    [InlineData("Sales tax")]
    [InlineData("SALES TAX")]
    [InlineData("State & local (WA)")]
    [InlineData("Use-tax, city/county. O'Neil")]
    public void IsValidNameText_accepts_Latin_letters_the_space_and_the_allowed_signs(string name)
    {
        Assert.True(TaxRules.IsValidNameText(name));
    }

    [Theory]
    [InlineData("Tax 2")]
    [InlineData("Tax #1")]
    [InlineData("Tax!")]
    [InlineData("Tax \"A\"")]
    [InlineData("Impuesto señal")]
    [InlineData("Tax_A")]
    public void IsValidNameText_refuses_digits_and_other_characters(string name)
    {
        Assert.False(TaxRules.IsValidNameText(name));
    }

    [Theory]
    [InlineData("  Sales   tax ", "Sales tax")]
    [InlineData("O’Neil tax", "O'Neil tax")]
    [InlineData("Sales\ttax", "Sales tax")]
    public void CleanName_cleans_like_the_address(string input, string expected)
    {
        Assert.Equal(expected, TaxRules.CleanName(input));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void CleanName_returns_null_when_nothing_is_left(string? input)
    {
        Assert.Null(TaxRules.CleanName(input));
    }

    [Fact]
    public void Normalize_drops_trailing_zeros()
    {
        Assert.Equal("8.5", TaxRules.Normalize(8.500m).ToString(System.Globalization.CultureInfo.InvariantCulture));
        Assert.Equal("8.875", TaxRules.Normalize(8.8750m).ToString(System.Globalization.CultureInfo.InvariantCulture));
        Assert.Equal("0", TaxRules.Normalize(0.000m).ToString(System.Globalization.CultureInfo.InvariantCulture));
        Assert.Equal("100", TaxRules.Normalize(100.000m).ToString(System.Globalization.CultureInfo.InvariantCulture));
    }
}