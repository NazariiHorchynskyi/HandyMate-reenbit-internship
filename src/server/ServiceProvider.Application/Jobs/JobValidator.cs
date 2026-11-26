using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Jobs;

/// <summary>
/// Checks a new Job before anything is loaded and returns every field error at once (Design Note 3.1-T1a/T1b), in the
/// order of the request body: <c>customerId</c>, <c>address</c>, <c>description</c>, <c>visits</c>, then each Visit's
/// <c>date</c>, <c>startTime</c>, <c>endTime</c> and <c>purpose</c> as <c>visits[i].date</c>. The rules themselves are in
/// <see cref="JobRules"/> and, for the address, <see cref="CustomerRules"/>. Each field gets at most one error. With
/// more than 5 Visits the Visits themselves are not checked. A Visit date before today in the Provider's time zone is
/// refused (decision E2); an end time earlier than the start time means the next day, so only an end equal to the start
/// is refused (decision F), and a Visit longer than 23 hours is refused after that check.
/// </summary>
public static class JobValidator
{
    public const string CustomerIdField = "customerId";
    public const string AddressField = "address";
    public const string DescriptionField = "description";
    public const string VisitsField = "visits";
    public const string VisitDateField = "date";
    public const string VisitStartTimeField = "startTime";
    public const string VisitEndTimeField = "endTime";
    public const string VisitPurposeField = "purpose";

    /// <param name="job">The Job as typed.</param>
    /// <param name="today">Today in the Provider's time zone (<see cref="JobRules.TodayIn"/>); a Visit before it is refused.</param>
    public static IReadOnlyList<JobError> Validate(JobInput job, DateOnly today)
    {
        ArgumentNullException.ThrowIfNull(job);

        List<JobError> errors = [];

        if (job.CustomerId is not { } customerId || customerId == Guid.Empty)
        {
            errors.Add(new JobError(JobErrorCodes.CustomerRequired, CustomerIdField));
        }

        if (AddressError(job.Address) is { } addressError)
        {
            errors.Add(new JobError(addressError, AddressField));
        }

        if (OneLineTextError(
                job.Description,
                JobRules.DescriptionMaxLength,
                JobErrorCodes.DescriptionRequired,
                JobErrorCodes.DescriptionInvalid,
                JobErrorCodes.DescriptionTooLong) is { } descriptionError)
        {
            errors.Add(new JobError(descriptionError, DescriptionField));
        }

        ValidateVisits(job.Visits ?? [], today, errors);

        return errors;
    }

    private static string? AddressError(string? address)
    {
        // Empty is fine: a Job does not need an address.
        if (CustomerRules.CleanText(address) is not { } cleaned)
        {
            return null;
        }

        // Too long is told first, as on the Customer card: one code per field is enough.
        if (cleaned.Length > JobRules.AddressMaxLength)
        {
            return JobErrorCodes.AddressTooLong;
        }

        return CustomerRules.IsValidAddressText(cleaned) ? null : JobErrorCodes.AddressInvalid;
    }

    private static string? OneLineTextError(string? value, int maxLength, string requiredCode, string invalidCode, string tooLongCode)
    {
        if (JobRules.CleanText(value) is not { } cleaned)
        {
            return requiredCode;
        }

        if (!JobRules.IsSingleLine(cleaned))
        {
            return invalidCode;
        }

        return cleaned.Length > maxLength ? tooLongCode : null;
    }

    private static void ValidateVisits(IReadOnlyList<VisitCardInput?> visits, DateOnly today, List<JobError> errors)
    {
        if (visits.Count < JobRules.MinVisits)
        {
            errors.Add(new JobError(JobErrorCodes.VisitsRequired, VisitsField));
            return;
        }

        if (visits.Count > JobRules.MaxVisits)
        {
            errors.Add(new JobError(JobErrorCodes.TooManyVisits, VisitsField));

            // The Visits are not checked: a list of thousands would give errors for each one.
            return;
        }

        for (var index = 0; index < visits.Count; index++)
        {
            ValidateVisit(visits[index], $"{VisitsField}[{index}]", today, errors);
        }
    }

    // A null entry keeps its index and gets every required error.
    private static void ValidateVisit(VisitCardInput? visit, string field, DateOnly today, List<JobError> errors)
    {
        if (visit?.Date is not { } date)
        {
            errors.Add(new JobError(JobErrorCodes.VisitDateRequired, $"{field}.{VisitDateField}"));
        }
        else if (date < today)
        {
            errors.Add(new JobError(JobErrorCodes.VisitDateInPast, $"{field}.{VisitDateField}"));
        }

        if (visit?.StartTime is null)
        {
            errors.Add(new JobError(JobErrorCodes.VisitStartTimeRequired, $"{field}.{VisitStartTimeField}"));
        }

        if (visit?.EndTime is not { } endTime)
        {
            errors.Add(new JobError(JobErrorCodes.VisitEndTimeRequired, $"{field}.{VisitEndTimeField}"));
        }
        else if (endTime == visit.StartTime)
        {
            // An earlier end is the next day (decision F); only a Visit of no length is refused.
            errors.Add(new JobError(JobErrorCodes.VisitEndNotAfterStart, $"{field}.{VisitEndTimeField}"));
        }
        else if (visit.StartTime is { } startTime
            && JobRules.VisitLength(startTime, endTime) > TimeSpan.FromHours(JobRules.MaxVisitHours))
        {
            errors.Add(new JobError(JobErrorCodes.VisitDurationTooLong, $"{field}.{VisitEndTimeField}"));
        }

        if (OneLineTextError(
                visit?.Purpose,
                JobRules.PurposeMaxLength,
                JobErrorCodes.VisitPurposeRequired,
                JobErrorCodes.VisitPurposeInvalid,
                JobErrorCodes.VisitPurposeTooLong) is { } purposeError)
        {
            errors.Add(new JobError(purposeError, $"{field}.{VisitPurposeField}"));
        }
    }
}