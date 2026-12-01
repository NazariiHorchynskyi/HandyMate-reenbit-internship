using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Jobs;

/// <summary>
/// Checks one Visit that is added or changed, before anything is loaded, and returns every field error at once (Story 3.3,
/// Design Notes 3.3-T1a and 3.3-T1b, decisions A1 and E1), in the order <c>date</c>, <c>startTime</c>, <c>endTime</c>,
/// <c>purpose</c>. The field names are the plain ones (<see cref="DateField"/> and the like), not
/// <c>visits[i].date</c>. The rules are in <see cref="ValidateVisit"/>, which <see cref="JobValidator"/> also runs for each
/// Visit of a new Job (an end earlier than the start is the next day; only an end equal to the start is refused). The date
/// rule, the same for a new Job: a Visit that would already be over (<see cref="JobRules.IsVisitLocked"/>) is
/// <see cref="JobErrorCodes.VisitDateInPast"/> on <c>date</c>. So a Visit dated today is valid at any time of day, and one
/// from 11:00 PM yesterday to 1:00 AM today until 1:00 AM. Each field gets at most one error.
/// </summary>
public static class VisitValidator
{
    public const string DateField = "date";
    public const string StartTimeField = "startTime";
    public const string EndTimeField = "endTime";
    public const string PurposeField = "purpose";

    /// <summary>The Visit named in the route of a Visit change or delete: where <see cref="JobErrorCodes.VisitPastLocked"/> goes.</summary>
    public const string VisitIdField = "visitId";

    /// <summary>The Job named in the route of a Visit action: where <see cref="JobErrorCodes.JobLocked"/> goes (Story 3.5).</summary>
    public const string JobIdField = "jobId";

    /// <param name="visit">The Visit as typed.</param>
    /// <param name="localNow">The local date and time now in the Provider's time zone (<see cref="JobRules.NowIn"/>).</param>
    public static IReadOnlyList<JobError> Validate(VisitCardInput visit, DateTime localNow)
    {
        ArgumentNullException.ThrowIfNull(visit);

        List<JobError> errors = [];
        ValidateVisit(visit, fieldPrefix: null, localNow, errors);
        return errors;
    }

    /// <summary>
    /// Checks one Visit and adds its errors in the order <c>date</c>, <c>startTime</c>, <c>endTime</c>, <c>purpose</c>, at
    /// most one per field. A null Visit gets every required error.
    /// </summary>
    /// <param name="visit">The Visit as typed.</param>
    /// <param name="fieldPrefix">
    /// The prefix of the field names, e.g. <c>visits[0]</c> for <c>visits[0].date</c>; null for the plain names.
    /// </param>
    /// <param name="localNow">
    /// The local date and time now in the Provider's time zone (<see cref="JobRules.NowIn"/>): a Visit that would already be
    /// over then is <see cref="JobErrorCodes.VisitDateInPast"/>.
    /// </param>
    /// <param name="errors">Where the errors are added.</param>
    internal static void ValidateVisit(
        VisitCardInput? visit,
        string? fieldPrefix,
        DateTime localNow,
        List<JobError> errors)
    {
        string Field(string name) => fieldPrefix is null ? name : $"{fieldPrefix}.{name}";

        if (visit?.Date is not { } date)
        {
            errors.Add(new JobError(JobErrorCodes.VisitDateRequired, Field(DateField)));
        }
        else if (IsOver(date, visit, localNow))
        {
            errors.Add(new JobError(JobErrorCodes.VisitDateInPast, Field(DateField)));
        }

        if (visit?.StartTime is null)
        {
            errors.Add(new JobError(JobErrorCodes.VisitStartTimeRequired, Field(StartTimeField)));
        }

        if (visit?.EndTime is not { } endTime)
        {
            errors.Add(new JobError(JobErrorCodes.VisitEndTimeRequired, Field(EndTimeField)));
        }
        else if (endTime == visit.StartTime)
        {
            // An earlier end is the next day (decision F); only a Visit of no length is refused.
            errors.Add(new JobError(JobErrorCodes.VisitEndNotAfterStart, Field(EndTimeField)));
        }

        if (OneLineTextValidator.Error(
                visit?.Purpose,
                JobRules.PurposeMaxLength,
                JobErrorCodes.VisitPurposeRequired,
                JobErrorCodes.VisitPurposeInvalid,
                JobErrorCodes.VisitPurposeTooLong) is { } purposeError)
        {
            errors.Add(new JobError(purposeError, Field(PurposeField)));
        }
    }

    // With a missing time the Visit is over only if it is over whatever that time is: without a start it may end the
    // next day at its end time; without an end it may run past midnight, so only a date before yesterday is surely over.
    // An end equal to the start (refused anyway) counts as a Visit within one day.
    private static bool IsOver(DateOnly date, VisitCardInput visit, DateTime localNow) => visit switch
    {
        { StartTime: { } startTime, EndTime: { } endTime } => JobRules.IsVisitLocked(date, startTime, endTime, localNow),
        { EndTime: { } endTime } => JobRules.IsVisitLocked(date, TimeOnly.MaxValue, endTime, localNow),
        _ => date < DateOnly.FromDateTime(localNow).AddDays(-1),
    };
}