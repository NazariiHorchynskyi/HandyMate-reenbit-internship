namespace ServiceProvider.Application.Jobs;

/// <summary>How deleting a Job ended.</summary>
public enum JobDeleteStatus
{
    /// <summary>The Job and its Visits are deleted.</summary>
    Deleted,

    /// <summary>A Job rule refuses it (a Completed or Canceled Job, or the delete guard); nothing was deleted.</summary>
    Invalid,

    /// <summary>The Job does not exist, was already deleted, or is another Provider's; the cases are never told apart.</summary>
    NotFound,

    /// <summary>Another save changed the Job after it was loaded; the client reloads it.</summary>
    ChangedElsewhere,
}