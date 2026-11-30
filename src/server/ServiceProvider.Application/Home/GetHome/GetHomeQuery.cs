namespace ServiceProvider.Application.Home.GetHome;

/// <summary>
/// Reads the Home screen answer of the signed-in Provider (Story 3.8, Design Note 3.8-T1): the local date, the business
/// name, whether any Job exists and the upcoming Visits. No parameters: the window is always today and the next 2 days.
/// </summary>
public sealed record GetHomeQuery;