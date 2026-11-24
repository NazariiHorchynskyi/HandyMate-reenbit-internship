using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Domain.Jobs;

/// <summary>
/// A Job of one Customer of one Provider (Story 3.1, Design Note 3.1-T1a/T1b): a short description, the address as a copy
/// (not a link to the Customer's Address), the status, the day it was created in the Provider's time zone, the
/// edit-conflict version and 1 to 5 Visits. It belongs to exactly one Provider: <see cref="ProviderId"/> is set once, by
/// <see cref="Create"/>.
/// </summary>
/// <remarks>Stub (3.1-T1a): <see cref="Create"/> is implemented in 3.1-T1b.</remarks>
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

    /// <summary>The Visits, each with <see cref="Visit.JobId"/> set to <see cref="Id"/>.</summary>
    public IReadOnlyList<Visit> Visits => _visits;

    /// <summary>
    /// Creates an Active Job of <paramref name="providerId"/> with <see cref="Version"/> 0, created today in
    /// <paramref name="timeZoneId"/>, and its Visits.
    /// </summary>
    /// <param name="providerId">The signed-in Provider; required.</param>
    /// <param name="customerId">The Customer; required.</param>
    /// <param name="utcNow">The creation time, with a zero offset.</param>
    /// <param name="timeZoneId">The Provider's IANA time zone, e.g. <c>America/Chicago</c>; any zone the server knows.</param>
    /// <param name="address">Optional; the Customer address rules, up to 250 characters. Empty means none.</param>
    /// <param name="description">Required; trimmed, one line, up to 100 characters.</param>
    /// <param name="visits">1 to 5; each purpose trimmed, one line, up to 100 characters, and the end after the start.</param>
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
        IReadOnlyList<VisitInput> visits) =>
        throw new NotImplementedException();
}