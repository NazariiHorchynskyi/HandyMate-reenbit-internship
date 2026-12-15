namespace ServiceProvider.Domain.Jobs;

/// <summary>
/// The limits of an Expense (Story 6.1, Design Note 6.1-T1). The Application validator turns a broken rule into a field
/// error code; <see cref="Job.AddExpense"/> guards the same rules by throwing. The name is cleaned and checked with the
/// Job's text rules: <see cref="JobRules.CleanText"/> and <see cref="JobRules.IsSingleLine"/>.
/// </summary>
public static class ExpenseRules
{
    /// <summary>The longest Expense name, counted after <see cref="JobRules.CleanText"/>.</summary>
    public const int NameMaxLength = 100;

    /// <summary>The highest amount in USD.</summary>
    public const decimal AmountMax = 999_999.99m;

    /// <summary>The most decimal places an amount may have.</summary>
    public const int AmountDecimals = 2;

    /// <summary>The most Expenses a Job can have.</summary>
    public const int MaxExpenses = 20;

    /// <summary>
    /// Whether an amount is more than 0 and up to <see cref="AmountMax"/>, with at most <see cref="AmountDecimals"/>
    /// decimal places by value (<c>80.250</c> is fine, <c>80.255</c> is not).
    /// </summary>
    public static bool IsValidAmount(decimal amount) =>
        amount is > 0m and <= AmountMax && decimal.Round(amount, AmountDecimals) == amount;
}