using Microsoft.EntityFrameworkCore;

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
    public Task<JobDetails?> GetAsync(Guid jobId, CancellationToken cancellationToken) =>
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
             // The one delete guard, run on the row read (Design Note 3.6-T1, decision C1).
             JobRules.CanBeDeleted(job.Status),
             // TODO(Epics 4–6): the delete dialog trusts these two flags to name what a delete also removes. The Epic that
             // adds Draft Estimates and Invoices (4–5) or Expenses (6) must read them here, and extend
             // JobRules.CanBeDeleted, or a delete removes them without the Provider being told
             // (deferred-work.md, spec 3.6-T1).
             false,
             false))
        .SingleOrDefaultAsync(cancellationToken);

    // Tracked, through the isolation filter; the owned Visits load with their Job. A Visit added to or removed from the
    // Job is inserted or deleted by the next save, and the Job's and the Visits' Version tokens guard it.
    public Task<Job?> FindAsync(Guid jobId, CancellationToken cancellationToken) =>
        dbContext.Jobs.SingleOrDefaultAsync(job => job.Id == jobId, cancellationToken);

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