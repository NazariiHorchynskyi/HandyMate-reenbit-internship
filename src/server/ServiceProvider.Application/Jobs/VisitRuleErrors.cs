using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Jobs;

/// <summary>Turns a Job rule a Visit change broke (<see cref="VisitRuleException"/>) into its error code and field (Story 3.3).</summary>
internal static class VisitRuleErrors
{
    public static JobError From(VisitRule rule) => rule switch
    {
        VisitRule.TooManyVisits => new JobError(JobErrorCodes.TooManyVisits, JobValidator.VisitsField),
        VisitRule.VisitsRequired => new JobError(JobErrorCodes.VisitsRequired, JobValidator.VisitsField),
        VisitRule.PastLocked => new JobError(JobErrorCodes.VisitPastLocked, VisitValidator.VisitIdField),
        VisitRule.JobLocked => new JobError(JobErrorCodes.JobLocked, VisitValidator.JobIdField),
        _ => throw new InvalidOperationException($"Unknown {nameof(VisitRule)}: {rule}."),
    };
}