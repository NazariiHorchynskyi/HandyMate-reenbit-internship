using System.Text.Json.Serialization;

using ServiceProvider.Application.Jobs;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Api.Dto;

/// <summary>A Job, as <c>POST /api/jobs</c>, <c>GET /api/jobs/{id}</c>, <c>PUT /api/jobs/{id}</c> and the status actions return it.</summary>
/// <param name="Id">The Job id.</param>
/// <param name="Status"><c>Active</c> for a new Job, later <c>Completed</c> or <c>Canceled</c>.</param>
/// <param name="CreatedOn">The day the Job was created in the Provider's time zone, e.g. <c>2026-11-24</c>.</param>
/// <param name="CanceledOn">The day the Provider canceled the Job in the Provider's time zone; null unless <c>Canceled</c>.</param>
/// <param name="PaidOn">The day the Job was paid; null unless <c>Completed</c>.</param>
/// <param name="Customer">The Customer's contact details.</param>
/// <param name="Address">The Job's own address, in its cleaned-up form; null when none.</param>
/// <param name="Description">The short description, trimmed.</param>
/// <param name="Visits">The Visits, sorted by date, then start time, then the order they were entered in.</param>
/// <param name="Version">The edit-conflict version: 0 for a new Job.</param>
/// <param name="CanBeDeleted">Whether the Job can be deleted now: only an Active Job whose Estimate, if any, is a Draft and whose Invoice, if any, is Pending can (Stories 3.6, 4.1 and 5.1).</param>
/// <param name="HasDraftDocuments">Whether a delete also removes a Draft Estimate or a Pending Invoice (Story 5.1).</param>
/// <param name="HasExpenses">Whether the Job has at least one Expense, which a delete also removes (Story 6.1).</param>
/// <param name="Estimate">The Job's Estimate (Story 4.1): its number, status, day and total with tax; null when the Job has none.</param>
/// <param name="Invoice">The Job's Invoice (Story 5.1): its number, status, day and total; null when the Job has none.</param>
/// <param name="Expenses">The Expenses (Story 6.1) in the order they were added; empty when there are none.</param>
/// <param name="ExpensesTotal">The sum of the Expenses' amounts in USD; 0 when there are none.</param>
public sealed record JobResponse(
    Guid Id,
    [property: JsonConverter(typeof(JsonStringEnumConverter<JobStatus>))] JobStatus Status,
    DateOnly CreatedOn,
    DateOnly? CanceledOn,
    DateOnly? PaidOn,
    JobCustomerResponse Customer,
    string? Address,
    string Description,
    IReadOnlyList<VisitResponse> Visits,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] int Version,
    bool CanBeDeleted,
    bool HasDraftDocuments,
    bool HasExpenses,
    EstimateSummaryResponse? Estimate,
    InvoiceSummaryResponse? Invoice,
    IReadOnlyList<ExpenseResponse> Expenses,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal ExpensesTotal)
{
    public static JobResponse From(JobDetails job)
    {
        ArgumentNullException.ThrowIfNull(job);

        return new JobResponse(
            job.Id,
            job.Status,
            job.CreatedOn,
            job.CanceledOn,
            job.PaidOn,
            JobCustomerResponse.From(job.Customer),
            job.Address,
            job.Description,
            [.. job.Visits.Select(VisitResponse.From)],
            job.Version,
            job.CanBeDeleted,
            job.HasDraftDocuments,
            job.HasExpenses,
            job.Estimate is { } estimate ? EstimateSummaryResponse.From(estimate) : null,
            job.Invoice is { } invoice ? InvoiceSummaryResponse.From(invoice) : null,
            [.. job.Expenses.Select(ExpenseResponse.From)],
            job.ExpensesTotal);
    }
}