using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Jobs.ListVisitsOnDate;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// Reads the Provider's Visits in a range of days through <see cref="AppDbContext"/> (Design Note 3.3-T4). A Visit is an
/// owned type and cannot be queried on its own, so the read goes through <see cref="AppDbContext.Jobs"/>, whose
/// <see cref="AppDbContext.ProviderIsolationFilter"/> query filter limits it to the current Provider.
/// </summary>
internal sealed class VisitListReader(AppDbContext dbContext) : IVisitListReader
{
    // Every Job status counts for now: only Active exists. Story 3.5 adds Canceled, and its Visits are then left out
    // (decision B2, recorded in deferred-work.md).
    public async Task<IReadOnlyList<DayVisit>> ListAsync(DateOnly firstDay, DateOnly lastDay, CancellationToken cancellationToken) =>
        await dbContext.Jobs.AsNoTracking()
            .SelectMany(job => job.Visits)
            .Where(visit => visit.Date >= firstDay && visit.Date <= lastDay)
            .OrderBy(visit => visit.Date)
            .ThenBy(visit => visit.StartTime)
            .ThenBy(visit => visit.JobId)
            .ThenBy(visit => visit.Id)
            .Select(visit => new DayVisit(visit.Id, visit.JobId, visit.Date, visit.StartTime, visit.EndTime))
            .ToListAsync(cancellationToken);
}