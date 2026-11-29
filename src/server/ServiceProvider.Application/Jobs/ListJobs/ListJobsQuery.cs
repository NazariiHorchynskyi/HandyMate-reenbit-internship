namespace ServiceProvider.Application.Jobs.ListJobs;

/// <summary>
/// Lists every Job of the signed-in Provider for the Jobs screen (Story 3.7, Design Note 3.7-T1). No search or paging
/// parameters: the client builds the tabs, the groups and the search over these rows.
/// </summary>
public sealed record ListJobsQuery;