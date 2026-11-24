namespace ServiceProvider.Domain.Jobs;

/// <summary>A Visit as typed, given to <see cref="Job.Create"/>.</summary>
/// <param name="Date">The day of the Visit, in the Provider's time zone.</param>
/// <param name="StartTime">The local start time.</param>
/// <param name="EndTime">The local end time; later than <paramref name="StartTime"/>.</param>
/// <param name="Purpose">What the Visit is for; trimmed, one line, up to 100 characters.</param>
public sealed record VisitInput(DateOnly Date, TimeOnly StartTime, TimeOnly EndTime, string Purpose);