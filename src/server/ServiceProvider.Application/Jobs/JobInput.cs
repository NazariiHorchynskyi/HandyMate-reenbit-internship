namespace ServiceProvider.Application.Jobs;

/// <summary>
/// A new Job as typed (Story 3.1). Everything is nullable on purpose: a missing value is a field error from
/// <see cref="JobValidator"/>, not a generic binding error.
/// </summary>
/// <param name="CustomerId">The Customer; required. <see cref="Guid.Empty"/> counts as missing.</param>
/// <param name="Address">Where the work is done; optional, the Customer address rules.</param>
/// <param name="Description">The short description; required.</param>
/// <param name="Visits">1 to 5 Visits; null means none.</param>
public sealed record JobInput(
    Guid? CustomerId,
    string? Address,
    string? Description,
    IReadOnlyList<VisitCardInput?>? Visits);

/// <summary>One Visit as typed.</summary>
/// <param name="Date">The day of the Visit; required, and the Visit not already over in the Provider's time zone (the add rule, Design Note 3.3-T1b).</param>
/// <param name="StartTime">The local start time; required.</param>
/// <param name="EndTime">
/// The local end time; required and not equal to <paramref name="StartTime"/>. An end earlier than the start means the
/// next day (decision F), e.g. 11:00 PM to 1:00 AM.
/// </param>
/// <param name="Purpose">What the Visit is for; required.</param>
public sealed record VisitCardInput(DateOnly? Date, TimeOnly? StartTime, TimeOnly? EndTime, string? Purpose);