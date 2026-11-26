namespace ServiceProvider.Domain.Jobs;

/// <summary>A Visit as typed, given to <see cref="Job.Create"/>, <see cref="Job.AddVisit"/> and <see cref="Job.UpdateVisit"/>.</summary>
/// <param name="Date">
/// The day of the Visit, in the Provider's time zone; for a new Job and for an added or changed Visit, the Visit is not
/// already over (<see cref="JobRules.IsVisitLocked"/>).
/// </param>
/// <param name="StartTime">The local start time.</param>
/// <param name="EndTime">
/// The local end time; not equal to <paramref name="StartTime"/>. An end earlier than the start means the next day
/// (Design Note 3.1-T1b, decision F), e.g. 11:00 PM to 1:00 AM.
/// </param>
/// <param name="Purpose">What the Visit is for; trimmed, one line, up to 100 characters.</param>
public sealed record VisitInput(DateOnly Date, TimeOnly StartTime, TimeOnly EndTime, string Purpose);