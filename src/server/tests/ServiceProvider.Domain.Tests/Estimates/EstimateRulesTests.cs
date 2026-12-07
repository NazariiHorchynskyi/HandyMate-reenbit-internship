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
    [InlineData(0, false)]
    [InlineData(-3, false)]
    public void A_quantity_is_a_whole_number_above_0(int quantity, bool expected)
    {
        Assert.Equal(expected, EstimateRules.IsValidQuantity(quantity));
    }
}