namespace ServiceProvider.Api.Dto;

/// <summary>The "For" card of the Customer's page: copies kept on the Estimate.</summary>
/// <param name="Name">The Customer's name.</param>
/// <param name="Address">The Job's address; null when none.</param>
/// <param name="Phone">The Customer's first phone as 10 digits; null when none. The client formats it.</param>
public sealed record PublicEstimateCustomerResponse(string Name, string? Address, string? Phone);