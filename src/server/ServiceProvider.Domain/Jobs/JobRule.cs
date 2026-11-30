namespace ServiceProvider.Domain.Jobs;

/// <summary>
/// The Job rules that editing or deleting a Job can break (Story 3.6, Design Note 3.6-T1, decision A2). The Application
/// handler turns each one into an error code on <c>id</c>. The status actions keep their own <see cref="JobStatusRule"/>.
/// </summary>
public enum JobRule
{
    /// <summary>The Job is Canceled, so it can be neither edited nor deleted.</summary>
    Locked,

    /// <summary>The Job is Completed, so it can be neither edited nor deleted.</summary>
    CompletedLocked,

    /// <summary>
    /// The one delete guard (<see cref="JobRules.CanBeDeleted"/>) refuses the delete. No Job reaches it today: every Active
    /// Job can be deleted until Epics 4 and 5 add their documents to the guard.
    /// </summary>
    CannotBeDeleted,
}