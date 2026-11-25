namespace ServiceProvider.Application.Jobs;

/// <summary>
/// Stable error codes of a new Job and its Visits (Story 3.1, Design Notes 3.1-T1a section 4.2 and 3.1-T1b section 4),
/// one per rule. They are a public contract: the frontend maps each code to text, so a code is never renamed.
/// </summary>
/// <remarks>Application handlers return these codes; the Api's ErrorCodes references them, so each string is defined once.</remarks>
public static class JobErrorCodes
{
    /// <summary>No Customer (field <c>customerId</c>).</summary>
    public const string CustomerRequired = "job.customer_required";

    /// <summary>The Customer does not exist or is another Provider's; the two are never told apart (field <c>customerId</c>).</summary>
    public const string CustomerNotFound = "job.customer_not_found";

    /// <summary>No description, or spaces only (field <c>description</c>).</summary>
    public const string DescriptionRequired = "job.description_required";

    /// <summary>The description is over 100 characters after trimming (field <c>description</c>).</summary>
    public const string DescriptionTooLong = "job.description_too_long";

    /// <summary>The description has a line break (field <c>description</c>).</summary>
    public const string DescriptionInvalid = "job.description_invalid";

    /// <summary>The cleaned-up address is over 250 characters (field <c>address</c>).</summary>
    public const string AddressTooLong = "job.address_too_long";

    /// <summary>The address has a character the Customer address rule refuses (field <c>address</c>).</summary>
    public const string AddressInvalid = "job.address_invalid";

    /// <summary>No Visit (field <c>visits</c>).</summary>
    public const string VisitsRequired = "job.visits_required";

    /// <summary>More than 5 Visits (field <c>visits</c>).</summary>
    public const string TooManyVisits = "job.too_many_visits";

    /// <summary>A Visit without a date (field <c>visits[i].date</c>).</summary>
    public const string VisitDateRequired = "visit.date_required";

    /// <summary>
    /// A Visit dated before today in the Provider's time zone (field <c>visits[i].date</c>, decision E2; <c>date</c> when a
    /// Visit is added or changed, Story 3.3); today is fine.
    /// </summary>
    public const string VisitDateInPast = "visit.date_in_past";

    /// <summary>A Visit without a start time (field <c>visits[i].startTime</c>).</summary>
    public const string VisitStartTimeRequired = "visit.start_time_required";

    /// <summary>A Visit without an end time (field <c>visits[i].endTime</c>).</summary>
    public const string VisitEndTimeRequired = "visit.end_time_required";

    /// <summary>
    /// A Visit whose end time equals its start time, so it has no length (field <c>visits[i].endTime</c>). An end earlier
    /// than the start is valid and means the next day (decision F); the code keeps its name, as every shipped code.
    /// </summary>
    public const string VisitEndNotAfterStart = "visit.end_not_after_start";

    /// <summary>
    /// A Visit longer than 23 hours, counting an earlier end as the next day (field <c>visits[i].endTime</c>): 9:00 AM to
    /// 8:00 AM is fine, 9:00 AM to 8:59 AM is not. Checked after <see cref="VisitEndNotAfterStart"/>.
    /// </summary>
    public const string VisitDurationTooLong = "visit.duration_too_long";

    /// <summary>A Visit without a purpose, or spaces only (field <c>visits[i].purpose</c>).</summary>
    public const string VisitPurposeRequired = "visit.purpose_required";

    /// <summary>A Visit purpose over 100 characters after trimming (field <c>visits[i].purpose</c>).</summary>
    public const string VisitPurposeTooLong = "visit.purpose_too_long";

    /// <summary>A Visit purpose with a line break (field <c>visits[i].purpose</c>).</summary>
    public const string VisitPurposeInvalid = "visit.purpose_invalid";

    /// <summary>A Visit dated before today is changed or deleted; it is view only (field <c>visitId</c>; Story 3.3).</summary>
    public const string VisitPastLocked = "visit.past_locked";
}