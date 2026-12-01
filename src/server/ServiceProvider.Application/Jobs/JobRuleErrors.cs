using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Jobs;

/// <summary>
/// Turns a Job rule an edit or a delete broke (<see cref="JobRuleException"/>) into its error code on <see cref="IdField"/>
/// (Story 3.6, Design Note 3.6-T1, decision A2). Public, so the mapping of a rule no Job reaches yet can be tested.
/// </summary>
public static class JobRuleErrors
{
    /// <summary>The Job named in the route of an edit or a delete; the same field as a status action.</summary>
    public const string IdField = JobStatusRuleErrors.IdField;

    public static JobError From(JobRule rule) => rule switch
    {
        JobRule.Locked => new JobError(JobErrorCodes.JobLocked, IdField),
        JobRule.CompletedLocked => new JobError(JobErrorCodes.CompletedLocked, IdField),
        JobRule.CannotBeDeleted => new JobError(JobErrorCodes.CannotBeDeleted, IdField),
        _ => throw new InvalidOperationException($"Unknown {nameof(JobRule)}: {rule}."),
    };
}