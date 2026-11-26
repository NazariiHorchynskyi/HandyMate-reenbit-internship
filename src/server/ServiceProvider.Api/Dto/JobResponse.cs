using System.Text.Json.Serialization;

using ServiceProvider.Application.Jobs;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Api.Dto;

/// <summary>A Job, as <c>POST /api/jobs</c> and <c>GET /api/jobs/{id}</c> return it.</summary>
/// <param name="Id">The Job id.</param>
/// <param name="Status"><c>Active</c> for a new Job.</param>
/// <param name="CreatedOn">The day the Job was created in the Provider's time zone, e.g. <c>2026-11-24</c>.</param>
/// <param name="Customer">The Customer's contact details.</param>
/// <param name="Address">The Job's own address, in its cleaned-up form; null when none.</param>
/// <param name="Description">The short description, trimmed.</param>
/// <param name="Visits">The Visits, sorted by date, then start time, then the order they were entered in.</param>
/// <param name="Version">The edit-conflict version: 0 for a new Job.</param>
public sealed record JobResponse(
    Guid Id,
    [property: JsonConverter(typeof(JsonStringEnumConverter<JobStatus>))] JobStatus Status,
    DateOnly CreatedOn,
    JobCustomerResponse Customer,
    string? Address,
    string Description,
    IReadOnlyList<VisitResponse> Visits,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] int Version)
{
    public static JobResponse From(JobDetails job)
    {
        ArgumentNullException.ThrowIfNull(job);

        return new JobResponse(
            job.Id,
            job.Status,
            job.CreatedOn,
            JobCustomerResponse.From(job.Customer),
            job.Address,
            job.Description,
            [.. job.Visits.Select(VisitResponse.From)],
            job.Version);
    }
}