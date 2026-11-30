using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Home.GetHome;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// Reads the Home screen answer through <see cref="AppDbContext"/> (Design Note 3.8-T1): one small query for the business
/// name and whether any Job exists, one projection for the Visits. No explicit check of the current Provider here: the
/// <see cref="AppDbContext.ProviderIsolationFilter"/> query filter adds it to the SQL.
/// </summary>
internal sealed class HomeReader(AppDbContext dbContext) : IHomeReader
{
    // The window starts on today and takes in the next 2 days.
    private const int WindowDays = 2;

    public async Task<HomeData> GetAsync(DateTime localNow, CancellationToken cancellationToken)
    {
        var today = DateOnly.FromDateTime(localNow);
        var yesterday = today.AddDays(-1);
        var lastDay = today.AddDays(WindowDays);
        var time = TimeOnly.FromDateTime(localNow);

        // The Provider's own row (the filter limits Providers to the current one) and whether any Job exists, in any status.
        var profile = await dbContext.Providers.AsNoTracking()
            .Select(provider => new
            {
                provider.BusinessName,
                HasJobs = dbContext.Jobs.Any(),
            })
            .FirstOrDefaultAsync(cancellationToken)
            ?? throw new InvalidOperationException("The signed-in Provider was not found.");

        // One projection: the Active Jobs' Visits joined to their Customers, so every read of Visits is a seek on
        // IX_Visits_JobId. No per-Job "first Visit" here, so there is no ROW_NUMBER. The "not over" rule is shared with
        // the Jobs list.
        var visits = await (
            from job in dbContext.Jobs.AsNoTracking()
            where job.Status == JobStatus.Active
            join customer in dbContext.Customers.AsNoTracking() on job.CustomerId equals customer.Id
            from visit in job.Visits.AsQueryable().Where(VisitSql.IsNotOver(today, yesterday, time))
            where visit.Date <= lastDay
            orderby visit.Date, visit.StartTime, visit.Position, visit.Id
            select new HomeVisit(
                visit.Id,
                job.Id,
                visit.Date,
                visit.StartTime,
                visit.EndTime,
                visit.Purpose,
                customer.Name,
                job.Address,
                job.Description))
            .ToListAsync(cancellationToken);

        // The two reads share no snapshot: a Job created between them still means the Provider has Jobs.
        return new HomeData(today, profile.BusinessName, profile.HasJobs || visits.Count > 0, visits);
    }
}