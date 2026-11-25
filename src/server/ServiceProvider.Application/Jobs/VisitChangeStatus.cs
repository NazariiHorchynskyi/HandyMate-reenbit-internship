namespace ServiceProvider.Application.Jobs;

/// <summary>How adding or updating a Visit ended.</summary>
public enum VisitChangeStatus
{
    /// <summary>The Visit is saved.</summary>
    Saved,

    /// <summary>The input or a Job rule is broken; nothing was saved. For field errors the Job is not loaded.</summary>
    Invalid,

    /// <summary>The Job does not exist, is another Provider's, or the Visit is not this Job's; the cases are never told apart.</summary>
    NotFound,

    /// <summary>Update: the Visit was changed by another save after the client read it. Add: another save changed the Job after it was loaded. The client reloads.</summary>
    ChangedElsewhere,
}