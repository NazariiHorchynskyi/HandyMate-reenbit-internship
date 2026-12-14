namespace ServiceProvider.Application.Jobs;

/// <summary>How adding an Expense ended.</summary>
public enum ExpenseChangeStatus
{
    /// <summary>The Expense is saved.</summary>
    Saved,

    /// <summary>The input or a Job rule is broken; nothing was saved. For field errors the Job is not loaded.</summary>
    Invalid,

    /// <summary>The Job does not exist or is another Provider's; the cases are never told apart.</summary>
    NotFound,

    /// <summary>Another save changed the Job after it was loaded (for example an Expense added on another device). The client reloads.</summary>
    ChangedElsewhere,
}