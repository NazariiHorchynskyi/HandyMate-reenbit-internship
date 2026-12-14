using System.Globalization;

using ServiceProvider.Application.Jobs;

namespace ServiceProvider.Application.Tests.Jobs;

/// <summary>
/// The field rules of an added Expense, one error code per rule (Story 6.1, Design Note 6.1-T1, decision D). The errors name
/// the plain fields <c>name</c> and <c>amount</c>; each field gets at most one.
/// </summary>
public sealed class ExpenseValidatorTests
{
    // U+2028 (Unicode line separator): a line break that is neither CR nor LF.
    private const string LineSeparator = "\u2028";

    [Fact]
    public void A_valid_Expense_has_no_errors()
    {
        Assert.Empty(ExpenseValidator.Validate(new ExpenseInput("Mulch", 45.50m)));
    }

    [Fact]
    public void A_name_of_100_characters_after_trimming_is_valid()
    {
        Assert.Empty(ExpenseValidator.Validate(new ExpenseInput("  " + new string('n', 100) + "  ", 1m)));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void A_missing_empty_or_blank_name_is_name_required(string? name)
    {
        Assert.Equal(
            [new JobError(ExpenseErrorCodes.NameRequired, "name")],
            ExpenseValidator.Validate(new ExpenseInput(name, 1m)));
    }

    [Fact]
    public void A_name_of_101_characters_is_name_too_long()
    {
        Assert.Equal(
            [new JobError(ExpenseErrorCodes.NameTooLong, "name")],
            ExpenseValidator.Validate(new ExpenseInput(new string('n', 101), 1m)));
    }

    [Theory]
    [InlineData("Mulch\nand fuel")]
    [InlineData("Mulch\r\nand fuel")]
    [InlineData("Mulch" + LineSeparator + "and fuel")]
    public void A_name_with_a_line_break_is_name_one_line(string name)
    {
        Assert.Equal(
            [new JobError(ExpenseErrorCodes.NameOneLine, "name")],
            ExpenseValidator.Validate(new ExpenseInput(name, 1m)));
    }

    [Fact]
    public void A_long_name_with_a_line_break_is_name_one_line_only()
    {
        Assert.Equal(
            [new JobError(ExpenseErrorCodes.NameOneLine, "name")],
            ExpenseValidator.Validate(new ExpenseInput(new string('n', 60) + "\n" + new string('n', 60), 1m)));
    }

    [Theory]
    [InlineData("0.01")]
    [InlineData("999999.99")]
    public void An_amount_from_1_cent_to_999999_99_is_valid(string amount)
    {
        Assert.Empty(ExpenseValidator.Validate(new ExpenseInput("Mulch", Amount(amount))));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("0")]
    [InlineData("0.00")]
    [InlineData("-1.00")]
    [InlineData("1000000.00")]
    [InlineData("1.005")]
    public void A_missing_zero_negative_too_large_or_3_decimal_amount_is_amount_out_of_range(string? amount)
    {
        Assert.Equal(
            [new JobError(ExpenseErrorCodes.AmountOutOfRange, "amount")],
            ExpenseValidator.Validate(new ExpenseInput("Mulch", amount is null ? null : Amount(amount))));
    }

    [Fact]
    public void An_empty_body_returns_both_errors_at_once_name_first()
    {
        Assert.Equal(
            [
                new JobError(ExpenseErrorCodes.NameRequired, "name"),
                new JobError(ExpenseErrorCodes.AmountOutOfRange, "amount"),
            ],
            ExpenseValidator.Validate(new ExpenseInput(null, null)));
    }

    [Fact]
    public void The_codes_have_their_public_strings()
    {
        Assert.Equal(
            ["expense.name_required", "expense.name_too_long", "expense.name_one_line", "expense.amount_out_of_range", "expense.too_many"],
            [ExpenseErrorCodes.NameRequired, ExpenseErrorCodes.NameTooLong, ExpenseErrorCodes.NameOneLine, ExpenseErrorCodes.AmountOutOfRange, ExpenseErrorCodes.TooMany]);
    }

    private static decimal Amount(string amount) => decimal.Parse(amount, CultureInfo.InvariantCulture);
}