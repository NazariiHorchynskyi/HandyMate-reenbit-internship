using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Domain.Tests.Jobs;

/// <summary>The amount rule of an Expense (Story 6.1, Design Note 6.1-T1): more than $0 and up to $999,999.99, 2 decimals.</summary>
public sealed class ExpenseRulesTests
{
    [Theory]
    [InlineData("0.01", true)]
    [InlineData("1", true)]
    [InlineData("80.250", true)]
    [InlineData("999999.99", true)]
    [InlineData("0", false)]
    [InlineData("0.00", false)]
    [InlineData("-1.00", false)]
    [InlineData("-0.01", false)]
    [InlineData("1000000.00", false)]
    [InlineData("999999.991", false)]
    [InlineData("1.005", false)]
    public void IsValidAmount_takes_more_than_0_up_to_999999_99_with_2_decimals(string amount, bool valid)
    {
        Assert.Equal(valid, ExpenseRules.IsValidAmount(decimal.Parse(amount, System.Globalization.CultureInfo.InvariantCulture)));
    }

    [Fact]
    public void The_limits_are_100_characters_999999_99_2_decimals_and_20_Expenses()
    {
        Assert.Equal(
            (100, 999_999.99m, 2, 20),
            (ExpenseRules.NameMaxLength, ExpenseRules.AmountMax, ExpenseRules.AmountDecimals, ExpenseRules.MaxExpenses));
    }
}