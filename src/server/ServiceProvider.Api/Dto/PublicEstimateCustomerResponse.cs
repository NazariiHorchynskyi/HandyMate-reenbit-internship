namespace ServiceProvider.Api.Dto;

/// <summary>The "For" card of the Customer's page: the current details while the Estimate is open, after that the ones kept at the approval, or at the cancel for one that was never approved.</summary>
/// <param name="Name">The Customer's name.</param>
/// <param name="Address">The Job's address; null when none.</param>
/// <param name="Phone">The Customer's first phone as 10 digits; null when none. The client formats it.</param>
public sealed record PublicEstimateCustomerResponse(string Name, string? Address, string? Phone);