using System.Text;

using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Jobs.ListJobs;

/// <summary>
/// One row of the Jobs list (Story 3.7, Design Note 3.7-T1): what the Jobs screen shows and searches, with the next Visit
/// not yet over, or the last Visit when every Visit is over.
/// </summary>
/// <param name="Id">The Job id.</param>
/// <param name="Description">The Job description.</param>
/// <param name="Status">Active, Completed or Canceled.</param>
/// <param name="Address">The Job's own address; null when none.</param>
/// <param name="CustomerName">The Customer's name.</param>
/// <param name="CustomerPhones">The Customer's phone numbers as 10 digits, in their saved order; empty when none.</param>
/// <param name="NextVisit">The earliest Visit not yet over (by date, start time and the entered order); null when none.</param>
/// <param name="LastVisit">The latest Visit (by date, start time and the entered order), only when every Visit is over; otherwise null.</param>
/// <param name="PaidOn">The day the Job was paid; set for a Completed Job.</param>
/// <param name="CanceledOn">The day the Job was canceled; set for a Canceled Job.</param>
/// <param name="HasEstimate">True when the Job has an Estimate in any status (Story 4.14).</param>
/// <param name="HasInvoice">True when the Job has an Invoice in any status (Story 5.6).</param>
public sealed record JobListItem(
    Guid Id,
    string Description,
    JobStatus Status,
    string? Address,
    string CustomerName,
    IReadOnlyList<string> CustomerPhones,
    JobListVisit? NextVisit,
    JobListVisit? LastVisit,
    DateOnly? PaidOn,
    DateOnly? CanceledOn,
    bool HasEstimate,
    bool HasInvoice)
{
    // ToString() shows the id only: the rest is personal data, and an accidental log must not carry it.
    private bool PrintMembers(StringBuilder builder)
    {
        builder.Append("Id = ").Append(Id);
        return true;
    }
}