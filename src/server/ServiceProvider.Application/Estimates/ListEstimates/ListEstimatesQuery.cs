namespace ServiceProvider.Application.Estimates.ListEstimates;

/// <summary>
/// Lists every Estimate of the signed-in Provider for the Estimates tab (Story 4.13, Design Note 4.13-T1). No search or
/// paging parameters: the client builds the groups and the search over these rows.
/// </summary>
public sealed record ListEstimatesQuery;