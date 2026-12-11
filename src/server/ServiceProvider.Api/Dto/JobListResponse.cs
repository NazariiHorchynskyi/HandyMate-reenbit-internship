using System.Diagnostics.CodeAnalysis;
using System.Text;
using System.Text.Json.Serialization;

using ServiceProvider.Application.Jobs.ListJobs;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Api.Dto;

// The summaries stay on one line on purpose: a line break reaches openapi.json as \r\n on Windows and \n on Linux.
/// <summary>Every Job of the signed-in Provider for the Jobs screen (Story 3.7), with the Provider's local date, in an object so later fields do not break the contract.</summary>
/// <param name="Today">Today in the Provider's time zone, e.g. <c>2026-11-29</c>.</param>
/// <param name="Items">The rows, by creation day, newest first; Jobs of the same day in a stable order; empty when there are none.</param>
public sealed record JobListResponse(DateOnly Today, IReadOnlyList<JobListItemResponse> Items)
{
    public static JobListResponse From(JobList list)
    {
        ArgumentNullException.ThrowIfNull(list);

        return new JobListResponse(list.Today, [.. list.Items.Select(JobListItemResponse.From)]);
    }
}

/// <summary>One row of the Jobs list.</summary>
/// <param name="Id">The Job id.</param>
/// <param name="Description">The short description, trimmed.</param>
/// <param name="Status"><c>Active</c>, <c>Completed</c> or <c>Canceled</c>.</param>
/// <param name="Address">The Job's own address, in its cleaned-up form; null when none.</param>
/// <param name="CustomerName">The Customer's name.</param>
/// <param name="CustomerPhones">Every phone number of the Customer as 10 digits, e.g. <c>5552345678</c>, in their saved order; empty when none.</param>
/// <param name="NextVisit">The earliest Visit not yet over in the Provider's time zone (by date, start time and the order entered); null when every Visit is over.</param>
/// <param name="LastVisit">The latest Visit (by date, start time and the order entered), only when every Visit is over; otherwise null.</param>
/// <param name="PaidOn">The day the Job was paid; null unless <c>Completed</c>.</param>
/// <param name="CanceledOn">The day the Provider canceled the Job; null unless <c>Canceled</c>.</param>
/// <param name="HasEstimate">True when the Job has an Estimate in any status.</param>
/// <param name="HasInvoice">True when the Job has an Invoice in any status.</param>
public sealed record JobListItemResponse(
    Guid Id,
    string Description,
    [property: JsonConverter(typeof(JsonStringEnumConverter<JobStatus>))] JobStatus Status,
    string? Address,
    string CustomerName,
    IReadOnlyList<string> CustomerPhones,
    JobListVisitResponse? NextVisit,
    JobListVisitResponse? LastVisit,
    DateOnly? PaidOn,
    DateOnly? CanceledOn,
    bool HasEstimate,
    bool HasInvoice)
{
    public static JobListItemResponse From(JobListItem item)
    {
        ArgumentNullException.ThrowIfNull(item);

        return new JobListItemResponse(
            item.Id,
            item.Description,
            item.Status,
            item.Address,
            item.CustomerName,
            item.CustomerPhones,
            JobListVisitResponse.FromOrNull(item.NextVisit),
            JobListVisitResponse.FromOrNull(item.LastVisit),
            item.PaidOn,
            item.CanceledOn,
            item.HasEstimate,
            item.HasInvoice);
    }

    // ToString() shows the id only: the rest is personal data, and an accidental log must not carry it.
    private bool PrintMembers(StringBuilder builder)
    {
        builder.Append("Id = ").Append(Id);
        return true;
    }
}

/// <summary>A Visit as a row of the Jobs list shows it, in the Provider's local time, without a time zone; no id and no version.</summary>
/// <param name="Date">The day, e.g. <c>2026-11-30</c>.</param>
/// <param name="StartTime">The local start time, e.g. <c>08:00:00</c>.</param>
/// <param name="EndTime">The local end time; earlier than the start time when the Visit ends the next day.</param>
/// <param name="Purpose">What the Visit is for, trimmed.</param>
public sealed record JobListVisitResponse(DateOnly Date, TimeOnly StartTime, TimeOnly EndTime, string Purpose)
{
    public static JobListVisitResponse? FromOrNull(JobListVisit? visit) =>
        visit is null ? null : new JobListVisitResponse(visit.Date, visit.StartTime, visit.EndTime, visit.Purpose);

    // ToString() shows nothing: the Visit has no id, and the purpose may carry personal data.
    [SuppressMessage("Performance", "CA1822:Mark members as static", Justification = "A record's PrintMembers must be an instance method.")]
    private bool PrintMembers(StringBuilder builder) => false;
}