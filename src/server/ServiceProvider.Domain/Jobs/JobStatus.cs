namespace ServiceProvider.Domain.Jobs;

// The summary stays on one line on purpose: a line break in it reaches openapi.json as \r\n on Windows and \n on
// Linux, so the committed file would never match the CI build.
/// <summary>The status of a Job (Story 3.1): a new Job is Active; Completed and Canceled come with Story 3.5.</summary>
public enum JobStatus
{
    /// <summary>The Job is open; every new Job starts here.</summary>
    Active,
}