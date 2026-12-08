using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Domain.Tests.Estimates;

public sealed class EstimateRulesTests
{
    [Theory]
    [InlineData(1, "E-0001")]
    [InlineData(2, "E-0002")]
    [InlineData(42, "E-0042")]
    [InlineData(9999, "E-9999")]
    [InlineData(10000, "E-10000")]
    [InlineData(1234567, "E-1234567")]
    public void The_number_has_at_least_4_digits_and_no_upper_limit(int sequence, string expected)
    {
        Assert.Equal(expected, EstimateRules.FormatNumber(sequence));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public void A_sequence_below_1_is_refused(int sequence)
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => EstimateRules.FormatNumber(sequence));
    }

    [Theory]
    [InlineData(1, true)]
    [InlineData(500, true)]
    [InlineData(999, true)]
    [InlineData(1000, false)]
    [InlineData(int.MaxValue, false)]
    [InlineData(0, false)]
    [InlineData(-3, false)]
    public void A_quantity_is_a_whole_number_from_1_to_999(int quantity, bool expected)
    {
        Assert.Equal(expected, EstimateRules.IsValidQuantity(quantity));
    }

    [Fact]
    public void An_Estimate_has_at_most_20_items_and_a_quantity_of_at_most_999()
    {
        Assert.Equal(20, EstimateRules.MaxItems);
        Assert.Equal(999, EstimateRules.QuantityMax);
    }

    private static EstimateLineItemInput Item(decimal price, int quantity, TaxStatus tax) =>
        new("Item", price, CatalogItemType.Service, tax, quantity);

    [Fact]
    public void The_subtotal_is_the_sum_of_quantity_times_unit_price_of_every_item()
    {
        var items = new[] { Item(45m, 2, TaxStatus.Taxable), Item(80.5m, 1, TaxStatus.NotTaxable), Item(0.99m, 3, TaxStatus.Taxable) };

        Assert.Equal(173.47m, EstimateRules.CalculateSubtotal(items));
    }

    [Fact]
    public void The_taxable_sum_counts_only_the_Taxable_items()
    {
        var items = new[] { Item(45m, 2, TaxStatus.Taxable), Item(80.5m, 1, TaxStatus.NotTaxable), Item(0.99m, 3, TaxStatus.Taxable) };

        Assert.Equal(92.97m, EstimateRules.CalculateTaxableSum(items));
        Assert.Equal(0m, EstimateRules.CalculateTaxableSum([Item(80.5m, 1, TaxStatus.NotTaxable)]));
    }

    [Fact]
    public void The_largest_subtotal_is_exact()
    {
        var items = Enumerable.Repeat(Item(999_999.99m, 999, TaxStatus.Taxable), EstimateRules.MaxItems).ToArray();

        Assert.Equal(19_979_999_800.20m, EstimateRules.CalculateSubtotal(items));
    }

    [Theory]
    [InlineData(true, 0, true)]
    [InlineData(true, 8.875, false)]
    [InlineData(false, 0, false)]
    [InlineData(false, 8.875, false)]
    public void A_tax_rate_is_missing_when_an_item_is_Taxable_and_the_rate_is_0(bool hasTaxableItem, double rate, bool expected)
    {
        Assert.Equal(expected, EstimateRules.IsTaxRateMissing(hasTaxableItem, (decimal)rate));
    }

    [Theory]
    [InlineData("90", "8.875", "7.99")]       // 7.9875 rounds up
    [InlineData("10", "8.875", "0.89")]       // 0.8875 rounds up
    [InlineData("0.05", "10", "0.01")]        // 0.005 is exactly half: away from zero, not to even
    [InlineData("0.01", "50", "0.01")]        // 0.005
    [InlineData("0.03", "15", "0.00")]        // 0.0045 rounds down
    [InlineData("1.00", "8.25", "0.08")]      // 0.0825
    [InlineData("2.50", "8.25", "0.21")]      // 0.20625
    [InlineData("12.34", "7", "0.86")]        // 0.8638
    [InlineData("0.50", "1.001", "0.01")]     // 0.0050050
    [InlineData("90", "8.25", "7.43")]        // the mockup: 7.425 rounds up
    [InlineData("0.06", "8.25", "0.00")]      // 0.00495 rounds down
    [InlineData("10", "8.25", "0.83")]        // 0.825 is exactly half: up
    [InlineData("1", "0.5", "0.01")]          // 0.005 is exactly half: up
    [InlineData("998999990.01", "99.999", "998990000.01")]  // 999,999.99 x 999 at 99.999% stays exact
    [InlineData("100", "0", "0.00")]
    [InlineData("0", "8.875", "0.00")]
    [InlineData("19979999800.20", "100", "19979999800.20")]
    public void The_tax_is_the_rate_percent_of_the_taxable_sum_rounded_half_up_to_the_cent(string taxableSum, string rate, string expected)
    {
        var tax = EstimateRules.CalculateTax(
            decimal.Parse(taxableSum, System.Globalization.CultureInfo.InvariantCulture),
            decimal.Parse(rate, System.Globalization.CultureInfo.InvariantCulture));

        Assert.Equal(decimal.Parse(expected, System.Globalization.CultureInfo.InvariantCulture), tax);
    }

    [Fact]
    public void A_link_works_for_7_times_24_hours()
    {
        Assert.Equal(TimeSpan.FromHours(7 * 24), EstimateRules.LinkLifetime);
    }

    // Design Note 4.6-T1: a link works while now is before its expiry; at exactly the expiry it has expired.
    [Theory]
    [InlineData(-60, true)]
    [InlineData(-1, true)]
    [InlineData(0, false)]
    [InlineData(1, false)]
    public void A_link_works_only_before_its_expiry(int secondsFromExpiry, bool works)
    {
        var expiresAt = new DateTimeOffset(2026, 12, 11, 12, 0, 0, TimeSpan.Zero);

        Assert.Equal(works, EstimateRules.IsLinkWorking(expiresAt, expiresAt.AddSeconds(secondsFromExpiry)));
    }

    [Fact]
    public void Without_an_expiry_no_link_works()
    {
        Assert.False(EstimateRules.IsLinkWorking(null, DateTimeOffset.UnixEpoch));
    }

    // Design Note 4.8-T1: the comment of a rejection is trimmed at both ends, keeps its inner line breaks, and is null when blank.
    [Theory]
    [InlineData(null, null)]
    [InlineData("", null)]
    [InlineData(" \t\r\n ", null)]
    [InlineData("  Can you do $150?\n ", "Can you do $150?")]
    [InlineData("Line one\r\nLine two", "Line one\r\nLine two")]
    [InlineData("<b>Hi</b>", "<b>Hi</b>")]
    public void CleanComment_trims_keeps_inner_line_breaks_and_gives_null_when_blank(string? comment, string? expected)
    {
        Assert.Equal(expected, EstimateRules.CleanComment(comment));
    }
}