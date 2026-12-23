using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Jobs;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Infrastructure.Persistence.Configurations;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// Adds, reads and finds Jobs with their Visits through <see cref="AppDbContext"/> (Design Note 3.1-T1a/T1b). The isolation
/// query filter limits every read to the current Provider, and the Visits only ever come with their Job; the save
/// interceptor guards the saves.
/// </summary>
internal sealed class JobRepository(AppDbContext dbContext) : IJobRepository
{
    // The foreign key of an Expense to its Job (migration AddExpenses).
    private const string ExpenseJobForeignKey = "FK_Expenses_Jobs_JobId";

    public void Add(Job job) => dbContext.Jobs.Add(job);

    // The owned Visits are deleted with their Job by the next save; the Customer is not touched (the key takes no action).
    // A Draft Estimate goes with its Job, with its Line items (Story 4.1 with 3.6); the foreign key is Restrict, so it is
    // removed on purpose; its EstimateEvents go by the database's ON DELETE CASCADE (Design Note 4.12-T1). The guard
    // (Job.GuardDelete) has already refused an Estimate the Customer has answered. The delete side of the Job's documents, as
    // Job.CarryStatusToDocuments is the status side: a Pending Invoice goes too, with its Line items (Design Note 5.1-T1,
    // decision 3); the guard has refused any other Invoice status.
    public void Remove(Job job)
    {
        if (job.Estimate is { } estimate)
        {
            dbContext.Estimates.Remove(estimate);
        }

        if (job.Invoice is { } invoice)
        {
            dbContext.Invoices.Remove(invoice);
        }

        dbContext.Jobs.Remove(job);
    }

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

        // The Estimate summary (Story 4.1) in a query of its own, through its own isolation filter: its total is the stored
        // Total, the same value the Estimate shows (Design Note 4.3-T1).
        var estimate = await dbContext.Estimates
            .AsNoTracking()
            .Where(each => each.JobId == jobId)
            .Select(each => new EstimateSummary(
                each.Id,
                each.Number,
                each.Status,
                each.CreatedOn,
                each.Total,
                each.Version))
            .SingleOrDefaultAsync(cancellationToken);

        // The Invoice summary (Story 5.1) the same way: its stored Subtotal (for the Job Profit, Story 6.4) and Total.
        var invoice = await dbContext.Invoices
            .AsNoTracking()
            .Where(each => each.JobId == jobId)
            .Select(each => new InvoiceSummary(
                each.Id,
                each.Number,
                each.Status,
                each.CreatedOn,
                each.Subtotal,
                each.Total,
                each.Version))
            .SingleOrDefaultAsync(cancellationToken);

        // The Expenses (Story 6.1) in the order they were added, reached only through their Job and its isolation filter; no
        // index keeps Position unique, so the id breaks a tie and the order stays the same on every read. The total is summed
        // as decimal, so 20 of the highest amount still fit.
        var expenses = await dbContext.Jobs
            .AsNoTracking()
            .Where(job => job.Id == jobId)
            .SelectMany(job => job.Expenses)
            .OrderBy(expense => expense.Position)
            .ThenBy(expense => expense.Id)
            .Select(expense => new ExpenseDetails(expense.Id, expense.Name, expense.Amount, expense.Version))
            .ToListAsync(cancellationToken);

        // A Draft Estimate and a Pending Invoice go with their Job (Story 3.6 with 4.1 and 5.1, Design Note 5.1-T1, decision 3);
        // an Estimate the Customer has answered, or any other Invoice, keeps the Job from being deleted. Expenses never keep it
        // (FR25): they go with it, and HasExpenses lets the delete dialog say so.
        var canBeDeleted = JobRules.CanBeDeleted(details.Status, estimate?.Status, invoice?.Status);
        return details with
        {
            Estimate = estimate,
            Invoice = invoice,
            CanBeDeleted = canBeDeleted,
            HasDraftDocuments = canBeDeleted && (estimate?.Status == EstimateStatus.Draft || invoice?.Status == InvoiceStatus.Pending),
            HasExpenses = expenses.Count > 0,
            Expenses = expenses,
            ExpensesTotal = expenses.Sum(expense => expense.Amount),
        };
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
             // The Draft Estimate and Pending Invoice flag and their summaries come from queries of their own in GetAsync
             // (a named argument is not allowed in a query); GetAsync also sets HasExpenses with the Expenses (Story 6.1).
             false,
             false,
             null))
        .SingleOrDefaultAsync(cancellationToken);

    // Tracked, through the isolation filter; the owned Visits and Expenses (Story 6.1) load with their Job, and so does its
    // Estimate (with its Line items), which Cancel and MoveToActive change in the same save (Story 4.1), and its Invoice (with
    // its Line items), which they change in the same save too (Story 5.4), the delete guard reads and Remove deletes (Story 5.1).
    // A Visit added to or removed from the Job is inserted or deleted by the next save, and the Job's and the Visits' Version
    // tokens guard it; an Expense added, edited or removed is inserted, updated or deleted by the next save too, guarded by the
    // Job's Version (every Expense change raises it) and, for an edit or a delete, by the Expense's own Version (Story 6.2).
    // Split queries: the Visits and both documents' Line items in one query would return Visits x Estimate items x Invoice items
    // rows (review of PR #490).
    public Task<Job?> FindAsync(Guid jobId, CancellationToken cancellationToken) =>
        dbContext.Jobs
            .Include(job => job.Estimate)
            .Include(job => job.Invoice)
            .AsSplitQuery()
            .SingleOrDefaultAsync(job => job.Id == jobId, cancellationToken);

    // Only the Expenses: the edit and the delete of an Expense need neither the Visits nor the documents. Version is still the
    // Job's concurrency token and each Expense has its own, so the save is guarded as with FindAsync.
    public Task<Job?> FindWithExpensesAsync(Guid jobId, CancellationToken cancellationToken) =>
        dbContext.Jobs
            .Include(job => job.Expenses)
            .SingleOrDefaultAsync(job => job.Id == jobId, cancellationToken);

    // Tracked, through the isolation filter, with nothing else loaded: Complete touches no document, so it is safe here only.
    public Task<Job?> FindToCompleteAsync(Guid jobId, CancellationToken cancellationToken) =>
        dbContext.Jobs.SingleOrDefaultAsync(job => job.Id == jobId, cancellationToken);

    // Marks Version as modified with the value it has, so the UPDATE is SET Version = <same> WHERE Id = @id AND Version = <read>: the
    // concurrency token is checked, nothing changes and nothing is raised. The Job is tracked (FindAsync), so this adds no row.
    public void GuardVersion(Job job)
    {
        ArgumentNullException.ThrowIfNull(job);

        var entry = dbContext.Entry(job);
        if (entry.State == EntityState.Detached)
        {
            throw new InvalidOperationException("The Job is not tracked: load it with FindAsync before guarding its Version.");
        }

        entry.Property(each => each.Version).IsModified = true;
    }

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
        catch (Exception exception) when (SaveFailure.IsDeadlockVictim(exception))
        {
            // Rolled back as the victim of a deadlock with another save of the same rows: a lost save, as any other.
            dbContext.ChangeTracker.Clear();
            return false;
        }
        catch (DbUpdateException exception) when (SaveFailure.IsForeignKeyViolation(exception, ExpenseJobForeignKey))
        {
            // The Job was deleted after the load: the Expense INSERT runs before the Jobs UPDATE and hits the key, a lost save.
            dbContext.ChangeTracker.Clear();
            return false;
        }
        catch (DbUpdateException exception) when (SaveFailure.IsForeignKeyViolation(exception, JobConfiguration.CustomerForeignKeyName))
        {
            // A new Job whose Customer was deleted after the check (Story 2.3): a lost save too.
            dbContext.ChangeTracker.Clear();
            return false;
        }
    }
}