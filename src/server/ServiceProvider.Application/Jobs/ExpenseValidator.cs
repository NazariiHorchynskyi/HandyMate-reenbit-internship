using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Jobs;

/// <summary>
/// Checks an Expense that is added, before anything is loaded, and returns every field error at once (Story 6.1, Design
/// Note 6.1-T1), in the order <c>name</c>, <c>amount</c>. The rules are in <see cref="Domain.Jobs.ExpenseRules"/>. Each
/// field gets at most one error: the name is required, then one line, then not too long, after trimming; the amount is
/// <see cref="ExpenseErrorCodes.AmountOutOfRange"/> when it is missing or breaks a rule.
/// </summary>
public static class ExpenseValidator
{
    public const string NameField = "name";
    public const string AmountField = "amount";

    /// <summary>The Job's Expenses: where <see cref="ExpenseErrorCodes.TooMany"/> goes.</summary>
    public const string ExpensesField = "expenses";

    /// <param name="expense">The Expense as typed.</param>
    public static IReadOnlyList<JobError> Validate(ExpenseInput expense)
    {
        ArgumentNullException.ThrowIfNull(expense);

        var errors = new List<JobError>();

        if (OneLineTextValidator.Error(
                expense.Name,
                ExpenseRules.NameMaxLength,
                ExpenseErrorCodes.NameRequired,
                ExpenseErrorCodes.NameOneLine,
                ExpenseErrorCodes.NameTooLong) is { } nameError)
        {
            errors.Add(new JobError(nameError, NameField));
        }

        if (expense.Amount is not { } amount || !ExpenseRules.IsValidAmount(amount))
        {
            errors.Add(new JobError(ExpenseErrorCodes.AmountOutOfRange, AmountField));
        }

        return errors;
    }
}