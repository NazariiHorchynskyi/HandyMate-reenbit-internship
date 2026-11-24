namespace ServiceProvider.Domain.Jobs;

/// <summary>
/// The status of a Job (Story 3.1, Design Note 3.1-T1a/T1b): a new Job is Active. Completed and Canceled come with
/// Story 3.5.
/// </summary>
public enum JobStatus
{
    /// <summary>The Job is open; every new Job starts here.</summary>
    Active,
}