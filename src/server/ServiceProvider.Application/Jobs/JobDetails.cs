using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Invoices;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Jobs;

/// <summary>A Job as the create and read answers return it (Design Note 3.1-T1a/T1b, decision F1).</summary>
/// <param name="Id">The Job id.</param>
/// <param name="Status">Active for a new Job; Completed or Canceled later (Story 3.5).</param>
/// <param name="CreatedOn">The day the Job was created, in the Provider's time zone.</param>
/// <param name="CanceledOn">The day the Provider canceled the Job, in the Provider's time zone; null unless it is Canceled.</param>
/// <param name="PaidOn">The day the Job was paid; null unless it is Completed.</param>
/// <param name="Customer">The Customer's contact details.</param>
/// <param name="Address">The Job's own address; null when none.</param>
/// <param name="Description">The short description.</param>
/// <param name="Visits">The Visits, sorted by date, then start time, then the order they were entered in.</param>
/// <param name="Version">The edit-conflict version.</param>
/// <param name="CanBeDeleted">Whether the Job can be deleted now (<see cref="JobRules.CanBeDeleted"/>, Story 3.6): Active, its Estimate, if any, a Draft and its Invoice, if any, Pending.</param>
/// <param name="HasDraftDocuments">Whether the Job has a Draft Estimate or a Pending Invoice that a delete removes (Design Note 5.1-T1, decision 3).</param>
/// <param name="HasExpenses">Whether the Job has at least one Expense, which a delete removes (Story 6.1).</param>
/// <param name="Estimate">The Job's Estimate (Story 4.1) with its total; null when it has none.</param>
/// <param name="Invoice">The Job's Invoice (Story 5.1) with its total; null when it has none.</param>
public sealed record JobDetails(
    Guid Id,
    JobStatus Status,
    DateOnly CreatedOn,
    DateOnly? CanceledOn,
    DateOnly? PaidOn,
    JobCustomer Customer,
    string? Address,
    string Description,
    IReadOnlyList<VisitDetails> Visits,
    int Version,
    bool CanBeDeleted,
    bool HasDraftDocuments,
    bool HasExpenses,
    EstimateSummary? Estimate,
    InvoiceSummary? Invoice = null)
{
    /// <summary>The Expenses (Story 6.1) in the order they were added; empty when there are none.</summary>
    public IReadOnlyList<ExpenseDetails> Expenses { get; init; } = [];

    /// <summary>The sum of <see cref="Expenses"/>; 0 when there are none.</summary>
    public decimal ExpensesTotal { get; init; }
}

/// <summary>The Customer of a Job: contact details only, never the private notes.</summary>
/// <param name="Id">The Customer id.</param>
/// <param name="Name">The Customer's name.</param>
/// <param name="Email">The Customer's email.</param>
/// <param name="Phone">The Customer's first phone as 10 digits; null when none.</param>
public sealed record JobCustomer(Guid Id, string Name, string Email, string? Phone);

/// <summary>One Visit of a Job.</summary>
/// <param name="Id">The Visit id.</param>
/// <param name="Date">The day of the Visit.</param>
/// <param name="StartTime">The local start time.</param>
/// <param name="EndTime">The local end time.</param>
/// <param name="Purpose">What the Visit is for.</param>
/// <param name="Version">The Visit's edit-conflict version: 0 for a new Visit.</param>
public sealed record VisitDetails(Guid Id, DateOnly Date, TimeOnly StartTime, TimeOnly EndTime, string Purpose, int Version)
{
    /// <summary>The Visit as it is now in the Domain, e.g. right after it was added or changed.</summary>
    internal static VisitDetails From(Visit visit) =>
        new(visit.Id, visit.Date, visit.StartTime, visit.EndTime, visit.Purpose, visit.Version);
}