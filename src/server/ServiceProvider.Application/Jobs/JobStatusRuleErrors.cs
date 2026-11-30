using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Jobs;

/// <summary>
/// Turns a Job rule a status change broke (<see cref="JobStatusRuleException"/>) into its error code on <see cref="IdField"/>
/// (Story 3.5, Design Note 3.5-T1b, decision C1).
/// </summary>
internal static class JobStatusRuleErrors
{
    /// <summary>The Job named in the route of a status action.</summary>
    public const string IdField = "id";

    public static JobError From(JobStatusRule rule) => rule switch
    {
        JobStatusRule.CompletedLocked => new JobError(JobErrorCodes.CompletedLocked, IdField),
        JobStatusRule.AlreadyCanceled => new JobError(JobErrorCodes.AlreadyCanceled, IdField),
        JobStatusRule.NotCanceled => new JobError(JobErrorCodes.NotCanceled, IdField),
        // Only Job.Complete throws NotActive, and no endpoint calls it (Epic 8 handles it), so it has no code.
        _ => throw new InvalidOperationException($"No error code for {nameof(JobStatusRule)}: {rule}."),
    };
}