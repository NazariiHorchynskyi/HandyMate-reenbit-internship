namespace ServiceProvider.Application.Jobs;

/// <summary>How canceling a Job, moving it to Active or editing it ended.</summary>
public enum JobChangeStatus
{
    /// <summary>The Job is changed and saved.</summary>
    Changed,

    /// <summary>
    /// Invalid fields of an edit, or a Job rule refuses it (a Completed or Canceled Job cannot be canceled or edited; only a
    /// Canceled Job moves to Active); nothing was saved. The field tells the two apart: an error on <c>description</c> or
    /// <c>address</c> is the Provider's input to fix; an error on <c>id</c> is the Job's state, which the client cannot fix
    /// in the form, so it reads the Job again.
    /// </summary>
    Invalid,

    /// <summary>
    /// The Job does not exist or is another Provider's; the two are never told apart. Also a Job deleted on another device
    /// right after this change was saved.
    /// </summary>
    NotFound,

    /// <summary>The version is older than the Job's, or another save changed the Job after it was loaded; the client reloads it.</summary>
    ChangedElsewhere,
}