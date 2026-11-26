namespace ServiceProvider.Application.Jobs;

/// <summary>How canceling a Job or moving it to Active ended.</summary>
public enum JobStatusChangeStatus
{
    /// <summary>The status is changed and saved.</summary>
    Changed,

    /// <summary>A Job rule refuses it (a Completed or Canceled Job cannot be canceled; only a Canceled Job moves to Active); nothing was saved.</summary>
    Invalid,

    /// <summary>The Job does not exist or is another Provider's; the two are never told apart.</summary>
    NotFound,

    /// <summary>The version is older than the Job's, or another save changed the Job after it was loaded; the client reloads it.</summary>
    ChangedElsewhere,
}