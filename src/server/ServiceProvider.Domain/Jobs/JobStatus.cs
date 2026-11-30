namespace ServiceProvider.Domain.Jobs;

// The summary stays on one line on purpose: a line break in it reaches openapi.json as \r\n on Windows and \n on
// Linux, so the committed file would never match the CI build.
/// <summary>The status of a Job (Stories 3.1 and 3.5): a new Job is Active; Completed is set only by the payment (Epic 8) and Canceled by the Provider.</summary>
public enum JobStatus
{
    /// <summary>The Job is open; every new Job starts here.</summary>
    Active,

    /// <summary>The Job is paid and finished; set only by <see cref="Job.Complete"/> (Epic 8), never by a request.</summary>
    Completed,

    /// <summary>The Provider canceled the Job; <see cref="Job.MoveToActive"/> reopens it.</summary>
    Canceled,
}