using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Jobs;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// Adds, reads and finds Jobs with their Visits through <see cref="AppDbContext"/> (Design Note 3.1-T1a/T1b). The isolation
/// query filter limits every read to the current Provider, and the Visits only ever come with their Job; the save
/// interceptor guards the saves.
/// </summary>
internal sealed class JobRepository(AppDbContext dbContext) : IJobRepository
{
    public void Add(Job job) => dbContext.Jobs.Add(job);

    // The owned Visits are deleted with their Job by the next save; the Customer is not touched (the key takes no action).
    public void Remove(Job job) => dbContext.Jobs.Remove(job);

    // One no-tracking query that joins the Customer through its own isolation filter, with only its contact columns
    // (never the private notes) and its first phone by Position. The Visits are sorted in SQL by date, start time and
    // Position, the order they were entered in (Design Note 3.1-T1a, decision F1, with the Position tie-break of 3.1-T1b),
    // so the create answer and every later read have one order.
    public async Task<JobDetails?> GetAsync(Guid jobId, CancellationToken cancellationToken)
    {
        var details = await ReadJobAsync(jobId, cancellationToken);
        if (details is null)
        {
            return null;
        }

        // The Estimate summary (Story 4.1) in a query of its own, through its own isolation filter: its subtotal is the sum of
        // unit price times quantity of its Line items, without tax.
        var estimate = await dbContext.Estimates
            .AsNoTracking()
            .Where(each => each.JobId == jobId)
            .Select(each => new EstimateSummary(
                each.Id,
                each.Number,
                each.Status,
                each.CreatedOn,
                each.Items.Sum(item => item.UnitPrice * item.Quantity)))
            .SingleOrDefaultAsync(cancellationToken);

        return details with { Estimate = estimate };
    }

    private Task<JobDetails?> ReadJobAsync(Guid jobId, CancellationToken cancellationToken) =>
        (from job in dbContext.Jobs.AsNoTracking()
         join customer in dbContext.Customers.AsNoTracking() on job.CustomerId equals customer.Id
         where job.Id == jobId
         select new JobDetails(
             job.Id,
             job.Status,
             job.CreatedOn,
             job.CanceledOn,
             job.PaidOn,
             new JobCustomer(
                 customer.Id,
                 customer.Name,
                 customer.Email,
                 customer.Phones.OrderBy(phone => phone.Position).Select(phone => phone.Number).FirstOrDefault()),
             job.Address,
             job.Description,
             job.Visits
                 .OrderBy(visit => visit.Date)
                 .ThenBy(visit => visit.StartTime)
                 .ThenBy(visit => visit.Position)
                 .Select(visit => new VisitDetails(visit.Id, visit.Date, visit.StartTime, visit.EndTime, visit.Purpose, visit.Version))
                 .ToList(),
             job.Version,
             // The one delete guard on the status alone; GetAsync runs it again with the Estimate's status (Story 4.1).
             JobRules.CanBeDeleted(job.Status, null),
             // The Draft Estimate (and later Invoice) flag and the Estimate summary come from queries of their own in GetAsync
             // (a named argument is not allowed in a query). TODO(Epic 6): HasExpenses must read the Expenses, and extend
             // JobRules.CanBeDeleted, or a delete removes them without the Provider being told (deferred-work.md, spec 3.6-T1).
             false,
             false,
             // The Estimate summary: read in a query of its own by GetAsync (a named argument is not allowed in a query).
             null))
        .SingleOrDefaultAsync(cancellationToken);

    // Tracked, through the isolation filter; the owned Visits load with their Job, and so does its Estimate (with its Line
    // items), which Cancel and MoveToActive change in the same save (Story 4.1). A Visit added to or removed from the Job is
    // inserted or deleted by the next save, and the Job's and the Visits' Version tokens guard it.
    public Task<Job?> FindAsync(Guid jobId, CancellationToken cancellationToken) =>
        dbContext.Jobs.Include(job => job.Estimate).SingleOrDefaultAsync(job => job.Id == jobId, cancellationToken);

    // Archived Customers count: a Job can be added for one (Design Note 3.1-T1a, decision D2).
    public Task<bool> CustomerExistsAsync(Guid customerId, CancellationToken cancellationToken) =>
        dbContext.Customers.AnyAsync(customer => customer.Id == customerId, cancellationToken);

    public async Task<bool> SaveChangesAsync(CancellationToken cancellationToken)
    {
        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
            return true;
        }
        catch (DbUpdateConcurrencyException)
        {
            // The UPDATE matched no row: the Version (a concurrency token) changed after the load. Forget the tracked
            // Job, so the next load reads the row as it is now.
            dbContext.ChangeTracker.Clear();
            return false;
        }
    }
}