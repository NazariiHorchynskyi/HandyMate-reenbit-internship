using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Jobs.ListJobs;
using ServiceProvider.Domain;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// Reads the Jobs list rows through <see cref="AppDbContext"/> in one SQL query (Design Note 3.7-T1). No explicit check of
/// the current Provider here: the <see cref="AppDbContext.ProviderIsolationFilter"/> query filter adds it to the SQL.
/// </summary>
internal sealed class JobListReader(AppDbContext dbContext) : IJobListReader
{
    public async Task<IReadOnlyList<JobListItem>> ListAsync(DateTime localNow, CancellationToken cancellationToken)
    {
        // A Visit is not over while its end (date + end time, a day later when the end is earlier than the start) is after
        // now: any later day; today, unless it ended at or before now; yesterday's Visit past midnight that is still
        // running. Older days are always over.
        var today = DateOnly.FromDateTime(localNow);
        var yesterday = today.AddDays(-1);
        var time = TimeOnly.FromDateTime(localNow);

        // One query that reads only the Provider's own Visits: each Visit's id by a TOP(1) subquery on the Job's own Visits,
        // then that Visit by OUTER APPLY, so every read of Visits is a seek on IX_Visits_JobId. The default FirstOrDefault()
        // of a projected Visit would number every Visit of every Provider with ROW_NUMBER. The Customer join goes through
        // its own isolation filter, and so do the Estimate and Invoice checks (HasEstimate, HasInvoice); the
        // (ProviderId, CreatedOn) index finds the Provider's Jobs. The order is set after the read (below).
        var rows = await (
            from job in dbContext.Jobs.AsNoTracking()
            join customer in dbContext.Customers.AsNoTracking() on job.CustomerId equals customer.Id
            let nextVisitId = job.Visits
                .AsQueryable()
                .Where(VisitSql.IsNotOver(today, yesterday, time))
                .OrderBy(visit => visit.Date)
                .ThenBy(visit => visit.StartTime)
                .ThenBy(visit => visit.Position)
                .Select(visit => (Guid?)visit.Id)
                .FirstOrDefault()
            let lastVisitId = job.Visits
                .OrderByDescending(visit => visit.Date)
                .ThenByDescending(visit => visit.StartTime)
                .ThenByDescending(visit => visit.Position)
                .Select(visit => (Guid?)visit.Id)
                .FirstOrDefault()
            select new
            {
                job.CreatedOn,
                Item = new JobListItem(
                    job.Id,
                    job.Description,
                    job.Status,
                    job.Address,
                    customer.Name,
                    customer.Phones.OrderBy(phone => phone.Position).Select(phone => phone.Number).ToList(),
                    job.Visits
                        .Where(visit => visit.Id == nextVisitId)
                        .Select(visit => new JobListVisit(visit.Date, visit.StartTime, visit.EndTime, visit.Purpose))
                        .FirstOrDefault(),
                    job.Visits
                        .Where(visit => visit.Id == lastVisitId)
                        .Select(visit => new JobListVisit(visit.Date, visit.StartTime, visit.EndTime, visit.Purpose))
                        .FirstOrDefault(),
                    job.PaidOn,
                    job.CanceledOn,
                    job.Estimate != null,
                    job.Invoice != null),
            })
            .ToListAsync(cancellationToken);

        // Newest creation day first, and newest Job first within a day (Design Note BUG-020): by the creation time each id
        // carries (a version-7 GUID made by Job.Create), sorted here because SQL Server orders a uniqueidentifier by other
        // bytes. The whole list is read anyway (no paging); an id of another version goes last in its day. This is the only
        // place that orders the Jobs list.
        return
        [
            .. rows
                .OrderByDescending(row => row.CreatedOn)
                .ThenByDescending(row => GuidV7.TimeOf(row.Item.Id) ?? DateTimeOffset.MinValue)
                .ThenBy(row => row.Item.Id)
                // The last Visit is sent only when every Visit is over, so a Job with Visits has exactly one of the two set.
                .Select(row => row.Item.NextVisit is null ? row.Item : row.Item with { LastVisit = null }),
        ];
    }
}