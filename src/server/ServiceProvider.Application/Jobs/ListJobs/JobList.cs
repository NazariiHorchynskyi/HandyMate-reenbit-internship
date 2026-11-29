namespace ServiceProvider.Application.Jobs.ListJobs;

/// <summary>The Jobs list (Story 3.7, Design Note 3.7-T1) with the Provider's local date.</summary>
/// <param name="Today">Today in the Provider's time zone: the client groups the Active Jobs by it.</param>
/// <param name="Items">The rows, newest Job first; empty when there are none.</param>
public sealed record JobList(DateOnly Today, IReadOnlyList<JobListItem> Items);