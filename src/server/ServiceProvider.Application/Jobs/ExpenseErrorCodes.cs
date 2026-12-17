namespace ServiceProvider.Application.Jobs;

/// <summary>
/// Stable error codes of an Expense (Story 6.1, Design Note 6.1-T1, decision D), one per rule. They are a public contract:
/// the frontend maps each code to text, so a code is never renamed.
/// </summary>
/// <remarks>Application handlers return these codes; the Api's ErrorCodes references them, so each string is defined once.</remarks>
public static class ExpenseErrorCodes
{
    /// <summary>No name, or spaces only (field <c>name</c>).</summary>
    public const string NameRequired = "expense.name_required";

    /// <summary>A name over 100 characters after trimming (field <c>name</c>).</summary>
    public const string NameTooLong = "expense.name_too_long";

    /// <summary>A name with a line break (field <c>name</c>).</summary>
    public const string NameOneLine = "expense.name_one_line";

    /// <summary>No amount, 0, a negative amount, more than 999,999.99 or more than 2 decimals (field <c>amount</c>).</summary>
    public const string AmountOutOfRange = "expense.amount_out_of_range";

    /// <summary>The Job already has 20 Expenses (field <c>expenses</c>).</summary>
    public const string TooMany = "expense.too_many";
}