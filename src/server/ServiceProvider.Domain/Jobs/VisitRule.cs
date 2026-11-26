namespace ServiceProvider.Domain.Jobs;

/// <summary>
/// The Job rules that adding, changing or removing a Visit can break (Story 3.3, Design Note 3.3-T1a, decision D1). The
/// Application handler turns each one into an error code.
/// </summary>
public enum VisitRule
{
    /// <summary>The Job already has <see cref="JobRules.MaxVisits"/> Visits.</summary>
    TooManyVisits,

    /// <summary>The Visit is the Job's only one, so it cannot be removed.</summary>
    VisitsRequired,

    /// <summary>
    /// The Visit is over (its day and its end have passed, <see cref="JobRules.IsVisitLocked"/>), so it can no longer be
    /// changed or removed.
    /// </summary>
    PastLocked,

    /// <summary>
    /// The Job is Completed or Canceled (Story 3.5, Design Note 3.5-T1a, decision A1), so none of its Visits can be added,
    /// changed or removed. Checked before every other rule.
    /// </summary>
    JobLocked,
}