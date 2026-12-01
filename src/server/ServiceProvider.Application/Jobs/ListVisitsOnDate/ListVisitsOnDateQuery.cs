namespace ServiceProvider.Application.Jobs.ListVisitsOnDate;

/// <summary>
/// Lists the signed-in Provider's Visits around one day, on every Job, for the overlap warning of the Visit sheet
/// (Story 3.3, Design Note 3.3-T4, decisions C2 and F1).
/// </summary>
/// <param name="Date">The day picked in the Visit sheet; the answer covers the day before to the next day.</param>
public sealed record ListVisitsOnDateQuery(DateOnly Date);