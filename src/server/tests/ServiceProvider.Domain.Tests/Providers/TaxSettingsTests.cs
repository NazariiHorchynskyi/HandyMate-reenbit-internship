using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Domain.Tests.Providers;

public sealed class TaxSettingsTests
{
    [Fact]
    public void None_is_rate_0_without_a_name()
    {
        Assert.Null(TaxSettings.None.Name);
        Assert.Equal(0m, TaxSettings.None.Rate);
    }

    [Fact]
    public void Create_keeps_the_cleaned_name_and_the_rate()
    {
        var tax = TaxSettings.Create("  Sales ’  tax ", 8.875m);

        Assert.Equal("Sales ' tax", tax.Name);
        Assert.Equal(8.875m, tax.Rate);
    }

    [Fact]
    public void Create_drops_trailing_zeros_of_the_rate()
    {
        Assert.Equal("8.5", TaxSettings.Create("Sales tax", 8.500m).Rate.ToString(System.Globalization.CultureInfo.InvariantCulture));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("Sales tax")]
    [InlineData("Tax 2 #")]
    public void Create_with_rate_0_is_None_whatever_the_name(string? name)
    {
        Assert.Equal(TaxSettings.None, TaxSettings.Create(name, 0m));
        Assert.Equal(TaxSettings.None, TaxSettings.Create(name, 0.000m));
    }

    [Fact]
    public void Create_accepts_100_percent()
    {
        Assert.Equal(100m, TaxSettings.Create("Sales tax", 100m).Rate);
    }

    [Theory]
    [InlineData("-1")]
    [InlineData("100.001")]
    [InlineData("8.8751")]
    public void Create_with_a_rate_that_is_not_valid_throws(string rate)
    {
        Assert.Throws<ArgumentException>(
            () => TaxSettings.Create("Sales tax", decimal.Parse(rate, System.Globalization.CultureInfo.InvariantCulture)));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Create_with_a_rate_above_0_and_no_name_throws(string? name)
    {
        Assert.Throws<ArgumentException>(() => TaxSettings.Create(name, 5m));
    }

    [Fact]
    public void Create_accepts_a_name_of_30_characters_after_cleanup_and_refuses_31()
    {
        Assert.Equal(new string('a', 30), TaxSettings.Create($"  {new string('a', 30)}  ", 5m).Name);
        Assert.Throws<ArgumentException>(() => TaxSettings.Create(new string('a', 31), 5m));
    }

    [Theory]
    [InlineData("Tax 2")]
    [InlineData("Tax #")]
    [InlineData("Impôt")]
    public void Create_with_a_character_that_is_not_allowed_throws(string name)
    {
        Assert.Throws<ArgumentException>(() => TaxSettings.Create(name, 5m));
    }

    [Fact]
    public void Two_settings_with_the_same_name_and_rate_are_equal()
    {
        Assert.Equal(TaxSettings.Create("Sales tax", 8.875m), TaxSettings.Create(" Sales tax ", 8.8750m));
    }
}