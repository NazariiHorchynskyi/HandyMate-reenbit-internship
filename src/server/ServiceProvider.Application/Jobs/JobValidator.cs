using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Jobs;

/// <summary>
/// Checks a new Job before anything is loaded and returns every field error at once (Design Note 3.1-T1a/T1b), in the
/// order of the request body: <c>customerId</c>, <c>address</c>, <c>description</c>, <c>visits</c>, then each Visit's
/// <c>date</c>, <c>startTime</c>, <c>endTime</c> and <c>purpose</c> as <c>visits[i].date</c>. The rules themselves are in
/// <see cref="JobRules"/> and, for the address, <see cref="CustomerRules"/>. Each field gets at most one error. With
/// more than 5 Visits the Visits themselves are not checked. A Visit that would already be over in the Provider's time
/// zone is refused, the same rule as for an added Visit (Design Note 3.3-T1b); an end time earlier than the start time
/// means the next day, so only an end equal to the start is refused (decision F). The checks of one Visit are
/// <see cref="VisitValidator.ValidateVisit"/>, shared with a Visit that is added or changed.
/// </summary>
public static class JobValidator
{
    public const string CustomerIdField = "customerId";
    public const string AddressField = "address";
    public const string DescriptionField = "description";
    public const string VisitsField = "visits";

    /// <param name="job">The Job as typed.</param>
    /// <param name="localNow">
    /// The local date and time now in the Provider's time zone (<see cref="JobRules.NowIn"/>); a Visit already over then is
    /// refused.
    /// </param>
    public static IReadOnlyList<JobError> Validate(JobInput job, DateTime localNow)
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

        if (DescriptionError(job.Description) is { } descriptionError)
        {
            errors.Add(new JobError(descriptionError, DescriptionField));
        }

        ValidateVisits(job.Visits ?? [], localNow, errors);

        return errors;
    }

    /// <summary>
    /// Checks the fields of a Job edit (Story 3.6, Design Note 3.6-T1, decision B1) with the rules of a new Job, before
    /// anything is loaded: every error at once, in the order of the edit body, <c>description</c> then <c>address</c>.
    /// </summary>
    public static IReadOnlyList<JobError> ValidateEdit(string? description, string? address)
    {
        List<JobError> errors = [];

        if (DescriptionError(description) is { } descriptionError)
        {
            errors.Add(new JobError(descriptionError, DescriptionField));
        }

        if (AddressError(address) is { } addressError)
        {
            errors.Add(new JobError(addressError, AddressField));
        }

        return errors;
    }

    private static string? DescriptionError(string? description) =>
        OneLineTextValidator.Error(
            description,
            JobRules.DescriptionMaxLength,
            JobErrorCodes.DescriptionRequired,
            JobErrorCodes.DescriptionInvalid,
            JobErrorCodes.DescriptionTooLong);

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

    private static void ValidateVisits(IReadOnlyList<VisitCardInput?> visits, DateTime localNow, List<JobError> errors)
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
            VisitValidator.ValidateVisit(visits[index], $"{VisitsField}[{index}]", localNow, errors);
        }
    }
}