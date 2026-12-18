using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Jobs;

/// <summary>
/// Port: adds, reads and removes the current Provider's Jobs (<see cref="Providers.ICurrentProvider"/>). Another Provider's Job
/// or Customer is never found, exactly like a missing one. Implemented in Infrastructure.
/// </summary>
public interface IJobRepository
{
    /// <summary>Adds a new Job with its Visits; they are written by the next <see cref="SaveChangesAsync"/>.</summary>
    void Add(Job job);

    /// <summary>
    /// The Job for display (not tracked), with its Customer and its Visits sorted by date, then start time, then the order
    /// they were entered in; null when it does not exist or belongs to another Provider.
    /// </summary>
    Task<JobDetails?> GetAsync(Guid jobId, CancellationToken cancellationToken);

    /// <summary>
    /// The Job to change (tracked), with its Visits; null when it does not exist or belongs to another Provider. The
    /// Visits are the Job's own, so a Visit id that is not among them is another Job's, or already deleted. It must also
    /// load the Job's Estimate and Invoice: <c>Job.Cancel</c> and <c>Job.MoveToActive</c> change their status only when they
    /// are loaded, so a Job loaded without them would change status and leave its documents as they were, with no error.
    /// </summary>
    Task<Job?> FindAsync(Guid jobId, CancellationToken cancellationToken);

    /// <summary>
    /// The Job to change its Expenses (tracked), with only its Expenses loaded: no Visits, Estimate or Invoice. Null when it
    /// does not exist or belongs to another Provider. For the edit and the delete of an Expense only; the Job's and the
    /// Expense's versions still guard the save.
    /// </summary>
    Task<Job?> FindWithExpensesAsync(Guid jobId, CancellationToken cancellationToken);

    /// <summary>
    /// The Job alone (tracked), without its Visits, Estimate or Invoice, for <c>Job.Complete</c> only (Paid in cash and the Customer's
    /// Pay, Story 5.9); null when it is missing or another Provider's. Never Cancel or MoveToActive a Job loaded this way: they change
    /// the documents only when those are loaded (see <see cref="FindAsync"/>).
    /// </summary>
    Task<Job?> FindToCompleteAsync(Guid jobId, CancellationToken cancellationToken);

    /// <summary>
    /// Removes a Job found with <see cref="FindAsync"/>; the next <see cref="SaveChangesAsync"/> deletes it with its Visits, and its Draft
    /// Estimate with that Estimate's Line items, in one transaction. The Customer is not touched, and the Provider's last Estimate
    /// number stays, so the number is never used again.
    /// </summary>
    void Remove(Job job);

    /// <summary>
    /// Makes the next save check the Version of a Job found with <see cref="FindAsync"/> without raising it (Story 5.2, Design
    /// Note 5.2-T1, decision H): the save adds <c>WHERE Version = &lt;the one read&gt;</c> to the Job row, so a Job changed on another
    /// device after it was read (canceled, completed, edited) refuses the save. The creates of an Estimate and of an Invoice call it.
    /// </summary>
    void GuardVersion(Job job);

    /// <summary>Whether the Customer exists and is the current Provider's; an archived Customer counts.</summary>
    Task<bool> CustomerExistsAsync(Guid customerId, CancellationToken cancellationToken);

    /// <summary>
    /// Saves the added Job and its Visits, or the change made to (or the removal of) a Job found with <see cref="FindAsync"/>,
    /// in one transaction.
    /// </summary>
    /// <returns>
    /// True when saved; false when another save changed a loaded Job after it was loaded, or when the Customer of an added Job
    /// was deleted after <see cref="CustomerExistsAsync"/> (Story 2.3). Then nothing is saved and the Job is forgotten.
    /// </returns>
    Task<bool> SaveChangesAsync(CancellationToken cancellationToken);
}