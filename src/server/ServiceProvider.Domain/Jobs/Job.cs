using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Domain.Jobs;

/// <summary>
/// A Job of one Customer of one Provider (Story 3.1, Design Note 3.1-T1a/T1b): a short description, the address as a copy
/// (not a link to the Customer's Address), the status, the day it was created in the Provider's time zone, the
/// edit-conflict version and 1 to 5 Visits. It belongs to exactly one Provider: <see cref="ProviderId"/> is set once, by
/// <see cref="Create"/>.
/// </summary>
/// <remarks>Stub (3.3-T1a): <see cref="AddVisit"/>, <see cref="UpdateVisit"/> and <see cref="RemoveVisit"/> are implemented in 3.3-T1b.</remarks>
public sealed class Job : IProviderOwned
{
    private readonly List<Visit> _visits = [];

    // Used by EF Core to materialize rows; application code uses Create.
    private Job()
    {
        Description = string.Empty;
    }

    public Guid Id { get; private set; }

    /// <summary>The Provider the Job belongs to; never changes.</summary>
    public Guid ProviderId { get; private set; }

    /// <summary>The Customer of the Job, one of the Provider's own.</summary>
    public Guid CustomerId { get; private set; }

    /// <summary>
    /// Where the work is done, cleaned up like a Customer Address (<see cref="Customers.CustomerRules.CleanText"/>); null
    /// when none. A copy: editing the Customer's Address later does not change it.
    /// </summary>
    public string? Address { get; private set; }

    /// <summary>The short description, trimmed (<see cref="JobRules.CleanText"/>), one line, up to 100 characters.</summary>
    public string Description { get; private set; }

    /// <summary><see cref="JobStatus.Active"/> for a new Job.</summary>
    public JobStatus Status { get; private set; }

    /// <summary>The day the Job was created, in the Provider's time zone.</summary>
    public DateOnly CreatedOn { get; private set; }

    /// <summary>The edit-conflict version: 0 for a new Job.</summary>
    public int Version { get; private set; }

    /// <summary>
    /// The Visits, each with <see cref="Visit.JobId"/> set to <see cref="Id"/>. An end time earlier than the start time
    /// means the next day (decision F).
    /// </summary>
    public IReadOnlyList<Visit> Visits => _visits;

    /// <summary>
    /// Creates an Active Job of <paramref name="providerId"/> with <see cref="Version"/> 0, created today in
    /// <paramref name="timeZoneId"/> (<see cref="JobRules.TodayIn"/>), and its Visits. Every value is checked before the
    /// Job is made.
    /// </summary>
    /// <param name="providerId">The signed-in Provider; required.</param>
    /// <param name="customerId">The Customer; required.</param>
    /// <param name="utcNow">The creation time, with a zero offset.</param>
    /// <param name="timeZoneId">The Provider's IANA time zone, e.g. <c>America/Chicago</c>; any zone the server knows.</param>
    /// <param name="address">Optional; the Customer address rules, up to 250 characters. Empty means none.</param>
    /// <param name="description">Required; trimmed, one line, up to 100 characters.</param>
    /// <param name="visits">
    /// 1 to 5; each on <see cref="CreatedOn"/> or later, its purpose trimmed, one line, up to 100 characters, and its end
    /// not equal to its start. An end earlier than the start means the next day (Design Note 3.1-T1b, decision F), so
    /// 11:00 PM to 1:00 AM is stored as given; at most 23 hours long. Each Visit's Position is its index in this list.
    /// </param>
    /// <exception cref="ArgumentException">
    /// The Provider or Customer id is empty, the time is not UTC, the time zone is unknown, or a value breaks a rule.
    /// </exception>
    public static Job Create(
        Guid providerId,
        Guid customerId,
        DateTimeOffset utcNow,
        string timeZoneId,
        string? address,
        string description,
        IReadOnlyList<VisitInput> visits)
    {
        ArgumentNullException.ThrowIfNull(visits);

        if (providerId == Guid.Empty)
        {
            throw new ArgumentException("Provider id is required.", nameof(providerId));
        }

        if (customerId == Guid.Empty)
        {
            throw new ArgumentException("Customer id is required.", nameof(customerId));
        }

        // Checks the UTC offset and the time zone too.
        var today = JobRules.TodayIn(utcNow, timeZoneId);

        // Every value is checked before anything is made, as for the Customer card.
        var cleanAddress = GuardAddress(address);
        var cleanDescription = GuardOneLineText(description, JobRules.DescriptionMaxLength, nameof(description))
            ?? throw new ArgumentException("Description is required.", nameof(description));
        var cleanVisits = GuardVisits(visits, today);

        var job = new Job
        {
            // A version 7 GUID, made from the creation time.
            Id = Guid.CreateVersion7(utcNow),
            ProviderId = providerId,
            CustomerId = customerId,
            Address = cleanAddress,
            Description = cleanDescription,
            Status = JobStatus.Active,
            CreatedOn = today,
            Version = 0,
        };
        // Each Visit keeps its index in the list as its Position: the entered order.
        job._visits.AddRange(cleanVisits.Select((visit, position) =>
            Visit.Create(job.Id, position, utcNow, visit.Date, visit.StartTime, visit.EndTime, visit.Purpose)));
        return job;
    }

    /// <summary>
    /// Adds a Visit at <see cref="Visit.Version"/> 0 and raises <see cref="Version"/> by 1, so a second device that read the
    /// Job before cannot add a 6th Visit (Story 3.3, Design Note 3.3-T1a, decision C1). Overlapping Visits are allowed.
    /// </summary>
    /// <param name="visit">The Visit as typed; purpose trimmed, one line, up to 100 characters, and the end after the start.</param>
    /// <returns>The new Visit, with its own id and <see cref="Visit.JobId"/> set to <see cref="Id"/>.</returns>
    /// <exception cref="VisitRuleException"><see cref="VisitRule.TooManyVisits"/>: the Job already has 5 Visits.</exception>
    /// <exception cref="ArgumentException">A value breaks a rule.</exception>
    public Visit AddVisit(VisitInput visit) => throw new NotImplementedException();

    /// <summary>
    /// Replaces every field of one Visit and raises only that Visit's <see cref="Visit.Version"/> by 1; <see cref="Version"/>
    /// does not change.
    /// </summary>
    /// <param name="visitId">A Visit of this Job.</param>
    /// <param name="visit">The Visit as typed; the same rules as <see cref="AddVisit"/>.</param>
    /// <param name="today">Today in the Provider's time zone; a Visit dated before it is locked, one dated today is not.</param>
    /// <exception cref="VisitRuleException"><see cref="VisitRule.PastLocked"/>: the Visit is dated before <paramref name="today"/>.</exception>
    /// <exception cref="ArgumentException">The id is not a Visit of this Job, or a value breaks a rule.</exception>
    public void UpdateVisit(Guid visitId, VisitInput visit, DateOnly today) => throw new NotImplementedException();

    /// <summary>Removes one Visit and raises <see cref="Version"/> by 1, as <see cref="AddVisit"/> does.</summary>
    /// <param name="visitId">A Visit of this Job.</param>
    /// <param name="today">Today in the Provider's time zone; a Visit dated before it is locked, one dated today is not.</param>
    /// <exception cref="VisitRuleException"><see cref="VisitRule.VisitsRequired"/> for the only Visit, <see cref="VisitRule.PastLocked"/> for a Visit dated before <paramref name="today"/>.</exception>
    /// <exception cref="ArgumentException">The id is not a Visit of this Job.</exception>
    public void RemoveVisit(Guid visitId, DateOnly today) => throw new NotImplementedException();


    private static string? GuardAddress(string? address)
    {
        var cleaned = CustomerRules.CleanText(address);
        if (cleaned is null)
        {
            return null;
        }

        if (cleaned.Length > JobRules.AddressMaxLength)
        {
            throw new ArgumentException($"Address must be at most {JobRules.AddressMaxLength} characters.", nameof(address));
        }

        if (!CustomerRules.IsValidAddressText(cleaned))
        {
            throw new ArgumentException("Address has a character that is not allowed.", nameof(address));
        }

        return cleaned;
    }

    /// <returns>The cleaned text; null when it is empty (the caller decides whether that is allowed).</returns>
    private static string? GuardOneLineText(string? value, int maxLength, string parameterName)
    {
        var cleaned = JobRules.CleanText(value);
        if (cleaned is null)
        {
            return null;
        }

        if (!JobRules.IsSingleLine(cleaned))
        {
            throw new ArgumentException("The text must be on one line.", parameterName);
        }

        if (cleaned.Length > maxLength)
        {
            throw new ArgumentException($"The text must be at most {maxLength} characters.", parameterName);
        }

        return cleaned;
    }

    private static List<VisitInput> GuardVisits(IReadOnlyList<VisitInput> visits, DateOnly today)
    {
        if (visits.Count is < JobRules.MinVisits or > JobRules.MaxVisits)
        {
            throw new ArgumentException(
                $"A Job needs {JobRules.MinVisits} to {JobRules.MaxVisits} Visits.", nameof(visits));
        }

        return [.. visits.Select(visit => GuardVisit(visit, today))];
    }

    private static VisitInput GuardVisit(VisitInput visit, DateOnly today)
    {
        ArgumentNullException.ThrowIfNull(visit);

        if (visit.Date < today)
        {
            throw new ArgumentException("A Visit cannot be before today in the Provider's time zone.", nameof(visit));
        }

        // An earlier end is the next day (decision F); only a Visit of no length is refused.
        if (visit.EndTime == visit.StartTime)
        {
            throw new ArgumentException("A Visit's end time must differ from its start time.", nameof(visit));
        }

        if (JobRules.VisitLength(visit.StartTime, visit.EndTime) > TimeSpan.FromHours(JobRules.MaxVisitHours))
        {
            throw new ArgumentException($"A Visit can be at most {JobRules.MaxVisitHours} hours long.", nameof(visit));
        }

        var purpose = GuardOneLineText(visit.Purpose, JobRules.PurposeMaxLength, nameof(visit))
            ?? throw new ArgumentException("A Visit purpose is required.", nameof(visit));

        return visit with { Purpose = purpose };
    }
}