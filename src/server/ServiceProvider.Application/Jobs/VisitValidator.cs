using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Jobs;

/// <summary>
/// Checks one Visit that is added or changed, before anything is loaded, and returns every field error at once (Story 3.3,
/// Design Note 3.3-T1a, decision A1), in the order <c>date</c>, <c>startTime</c>, <c>endTime</c>, <c>purpose</c>. The field
/// names are the plain ones (<see cref="JobValidator.VisitDateField"/> and the like), not <c>visits[i].date</c>. The rules
/// are the Visit rules of <see cref="JobValidator"/> and <see cref="JobRules"/>, plus one more: a date before
/// <c>today</c> is <see cref="JobErrorCodes.VisitDateInPast"/> on <c>date</c>. The date is compared as a day, so today is
/// valid. Each field gets at most one error.
/// </summary>
/// <remarks>Stub (3.3-T1a): <see cref="Validate"/> is implemented in 3.3-T1b.</remarks>
public static class VisitValidator
{
    /// <param name="visit">The Visit as typed.</param>
    /// <param name="today">Today in the Provider's time zone.</param>
    public static IReadOnlyList<JobError> Validate(VisitCardInput visit, DateOnly today) => throw new NotImplementedException();
}