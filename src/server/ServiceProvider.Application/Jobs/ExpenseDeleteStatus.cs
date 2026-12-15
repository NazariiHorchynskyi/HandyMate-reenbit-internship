namespace ServiceProvider.Application.Jobs;

/// <summary>How deleting an Expense ended.</summary>
public enum ExpenseDeleteStatus
{
    /// <summary>The Expense is deleted.</summary>
    Deleted,

    /// <summary>The Job does not exist, is another Provider's, or the Expense is not this Job's (or was already deleted); the cases are never told apart.</summary>
    NotFound,

    /// <summary>Another save changed the Job or the Expense after it was loaded; the client reloads it.</summary>
    ChangedElsewhere,
}