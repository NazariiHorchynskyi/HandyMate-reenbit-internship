using System.Globalization;

using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Domain.Jobs;

/// <summary>
/// A Job of one Customer of one Provider (Story 3.1, Design Note 3.1-T1a/T1b): a short description, the address as a copy
/// (not a link to the Customer's Address), the status, the day it was created in the Provider's time zone, the
/// edit-conflict version and 1 to 5 Visits. It belongs to exactly one Provider: <see cref="ProviderId"/> is set once, by
/// <see cref="Create"/>.
/// </summary>
public sealed class Job : IProviderOwned
{
    private readonly List<Visit> _visits = [];
    private readonly List<Expense> _expenses = [];

    // Used by EF Core to materialize rows; application code uses Create.
    private Job()
    {
        Description = string.Empty;
    }

    public Guid Id { get; private set; }

    /// <summary>The Provider the Job belongs to; never changes.</summary>
    public Guid ProviderId { get; private set; }

    /// <summary>The Customer of the Job, one of the Provider's own.</summary>
    public Guid CustomerId { get; private set; }

    /// <summary>
    /// Where the work is done, cleaned up like a Customer Address (<see cref="Customers.CustomerRules.CleanText"/>); null
    /// when none. A copy: editing the Customer's Address later does not change it.
    /// </summary>
    public string? Address { get; private set; }

    /// <summary>
    /// The short description, trimmed (<see cref="JobRules.CleanText"/>), one line, up to 100 characters; changed only by
    /// <see cref="Update"/>, with the address.
    /// </summary>
    public string Description { get; private set; }

    /// <summary><see cref="JobStatus.Active"/> for a new Job; changed only by <see cref="Cancel"/>, <see cref="MoveToActive"/> and <see cref="Complete"/>.</summary>
    public JobStatus Status { get; private set; }

    /// <summary>The day the Job was created, in the Provider's time zone.</summary>
    public DateOnly CreatedOn { get; private set; }

    /// <summary>The day the Provider canceled the Job, in the Provider's time zone; null unless the Job is Canceled.</summary>
    public DateOnly? CanceledOn { get; private set; }

    /// <summary>The day the Job was paid; null unless the Job is Completed.</summary>
    public DateOnly? PaidOn { get; private set; }

    /// <summary>The edit-conflict version: 0 for a new Job.</summary>
    public int Version { get; private set; }

    /// <summary>
    /// The Visits, each with <see cref="Visit.JobId"/> set to <see cref="Id"/>. An end time earlier than the start time
    /// means the next day (decision F).
    /// </summary>
    public IReadOnlyList<Visit> Visits => _visits;

    /// <summary>
    /// The Expenses (Story 6.1), each with <see cref="Expense.JobId"/> set to <see cref="Id"/>, at most
    /// <see cref="ExpenseRules.MaxExpenses"/>; <see cref="Expense.Position"/> is the order they were added in.
    /// </summary>
    public IReadOnlyList<Expense> Expenses => _expenses;

    /// <summary>
    /// The Job's one Estimate (Story 4.1), or null. Set by <see cref="Estimates.Estimate.Create"/>; <see cref="Cancel"/> and
    /// <see cref="MoveToActive"/> change its status in the same save, and an Estimate never raises <see cref="Version"/>.
    /// It is loaded only when a caller asks for it.
    /// </summary>
    public Estimate? Estimate { get; private set; }

    // Called only by Estimate.Create, which has checked that the Job is Active and has no Estimate.
    internal void AttachEstimate(Estimate estimate) => Estimate = estimate;

    /// <summary>
    /// The Job's one Invoice (Story 5.1), or null. Set by <see cref="Invoices.Invoice.CreateFromEstimate"/> and <see cref="Invoices.Invoice.Create"/>; <see cref="Cancel"/>
    /// and <see cref="MoveToActive"/> change its status in the same save (Story 5.4), which raises the Invoice's own Version, never the Job's <see cref="Version"/>. It is loaded only when a caller asks for it.
    /// </summary>
    public Invoice? Invoice { get; private set; }

    // Called only by Invoice.CreateFromEstimate and Invoice.Create, which have checked that the Job has no Invoice.
    internal void AttachInvoice(Invoice invoice) => Invoice = invoice;

    /// <summary>
    /// Creates an Active Job of <paramref name="providerId"/> with <see cref="Version"/> 0, created today in
    /// <paramref name="timeZoneId"/> (<see cref="JobRules.TodayIn"/>), and its Visits. Every value is checked before the
    /// Job is made.
    /// </summary>
    /// <param name="providerId">The signed-in Provider; required.</param>
    /// <param name="customerId">The Customer; required.</param>
    /// <param name="utcNow">The creation time, with a zero offset.</param>
    /// <param name="timeZoneId">The Provider's IANA time zone, e.g. <c>America/Chicago</c>; any zone the server knows.</param>
    /// <param name="address">Optional; the Customer address rules, up to 250 characters. Empty means none.</param>
    /// <param name="description">Required; trimmed, one line, up to 100 characters.</param>
    /// <param name="visits">
    /// 1 to 5; each not already over in <paramref name="timeZoneId"/> (<see cref="JobRules.IsVisitLocked"/>, the rule of
    /// <see cref="AddVisit"/>), its purpose trimmed, one line, up to 100 characters, and its end not equal to its start. An end earlier than the start means the next day (Design Note 3.1-T1b, decision F), so
    /// 11:00 PM to 1:00 AM is stored as given. Each Visit's Position is its index in this list.
    /// </param>
    /// <exception cref="ArgumentException">
    /// The Provider or Customer id is empty, the time is not UTC, the time zone is unknown, or a value breaks a rule.
    /// </exception>
    public static Job Create(
        Guid providerId,
        Guid customerId,
        DateTimeOffset utcNow,
        string timeZoneId,
        string? address,
        string description,
        IReadOnlyList<VisitInput> visits)
    {
        ArgumentNullException.ThrowIfNull(visits);

        if (providerId == Guid.Empty)
        {
            throw new ArgumentException("Provider id is required.", nameof(providerId));
        }

        if (customerId == Guid.Empty)
        {
            throw new ArgumentException("Customer id is required.", nameof(customerId));
        }

        // Checks the UTC offset and the time zone too.
        var localNow = JobRules.NowIn(utcNow, timeZoneId);
        var today = DateOnly.FromDateTime(localNow);

        // Every value is checked before anything is made, as for the Customer card.
        var cleanAddress = GuardAddress(address);
        var cleanDescription = GuardOneLineText(description, JobRules.DescriptionMaxLength, nameof(description))
            ?? throw new ArgumentException("Description is required.", nameof(description));
        var cleanVisits = GuardVisits(visits, localNow);

        var job = new Job
        {
            // A version 7 GUID, made from the creation time.
            Id = Guid.CreateVersion7(utcNow),
            ProviderId = providerId,
            CustomerId = customerId,
            Address = cleanAddress,
            Description = cleanDescription,
            Status = JobStatus.Active,
            CreatedOn = today,
            Version = 0,
        };
        // Each Visit keeps its index in the list as its Position: the entered order.
        job._visits.AddRange(cleanVisits.Select((visit, position) =>
            // A version 7 GUID, made from the creation time.
            Visit.Create(Guid.CreateVersion7(utcNow), job.Id, position, visit.Date, visit.StartTime, visit.EndTime, visit.Purpose)));
        return job;
    }

    /// <summary>
    /// Adds a Visit at <see cref="Visit.Version"/> 0, after the others in the entered order (<see cref="Visit.Position"/> one
    /// above the highest), and raises <see cref="Version"/> by 1, so a second device that read the Job before cannot add a
    /// 6th Visit (Story 3.3, Design Note 3.3-T1a, decision C1). Overlapping Visits are allowed.
    /// </summary>
    /// <param name="visit">
    /// The Visit as typed: purpose trimmed, one line, up to 100 characters; the end not equal to the start (an earlier end
    /// is the next day); not already over at <paramref name="localNow"/> (<see cref="JobRules.IsVisitLocked"/>).
    /// </param>
    /// <param name="utcNow">The current time: the new Visit's id is a version 7 GUID made from it.</param>
    /// <param name="localNow">The local date and time now in the Provider's time zone (<see cref="JobRules.NowIn"/>).</param>
    /// <returns>The new Visit, with its own id and <see cref="Visit.JobId"/> set to <see cref="Id"/>.</returns>
    /// <exception cref="VisitRuleException">
    /// <see cref="VisitRule.JobLocked"/>: the Job is Completed or Canceled, checked first; <see cref="VisitRule.TooManyVisits"/>:
    /// the Job already has 5 Visits.
    /// </exception>
    /// <exception cref="ArgumentException">A value breaks a rule, or the Visit would already be over.</exception>
    public Visit AddVisit(VisitInput visit, DateTimeOffset utcNow, DateTime localNow)
    {
        GuardNotLocked();
        var clean = GuardVisit(visit);
        GuardNotOver(clean, localNow);

        if (_visits.Count >= JobRules.MaxVisits)
        {
            throw new VisitRuleException(VisitRule.TooManyVisits);
        }

        var position = _visits.Count == 0 ? 0 : _visits.Max(each => each.Position) + 1;

        // A version 7 GUID, made from the current time.
        var added = Visit.Create(Guid.CreateVersion7(utcNow), Id, position, clean.Date, clean.StartTime, clean.EndTime, clean.Purpose);
        _visits.Add(added);
        Version++;
        return added;
    }

    /// <summary>
    /// Replaces every field of one Visit and raises only that Visit's <see cref="Visit.Version"/> by 1; <see cref="Version"/>
    /// does not change.
    /// </summary>
    /// <param name="visitId">A Visit of this Job.</param>
    /// <param name="visit">The Visit as typed; the same rules as <see cref="AddVisit"/>.</param>
    /// <param name="localNow">
    /// The local date and time now in the Provider's time zone (<see cref="JobRules.NowIn"/>). A Visit is locked once its day
    /// and its end have both passed (<see cref="JobRules.IsVisitLocked"/>): a Visit dated today is not.
    /// </param>
    /// <exception cref="VisitRuleException">
    /// <see cref="VisitRule.JobLocked"/>: the Job is Completed or Canceled, checked first; <see cref="VisitRule.PastLocked"/>:
    /// the stored Visit is over.
    /// </exception>
    /// <exception cref="ArgumentException">
    /// The id is not a Visit of this Job, a value breaks a rule, or the new values would already be over.
    /// </exception>
    public void UpdateVisit(Guid visitId, VisitInput visit, DateTime localNow)
    {
        GuardNotLocked();
        var stored = FindVisit(visitId);
        var clean = GuardVisit(visit);

        if (IsOver(stored, localNow))
        {
            throw new VisitRuleException(VisitRule.PastLocked);
        }

        GuardNotOver(clean, localNow);

        stored.Update(clean.Date, clean.StartTime, clean.EndTime, clean.Purpose);
    }

    /// <summary>Removes one Visit and raises <see cref="Version"/> by 1, as <see cref="AddVisit"/> does.</summary>
    /// <param name="visitId">A Visit of this Job.</param>
    /// <param name="localNow">
    /// The local date and time now in the Provider's time zone (<see cref="JobRules.NowIn"/>); a Visit that is over
    /// (<see cref="JobRules.IsVisitLocked"/>) is locked.
    /// </param>
    /// <exception cref="VisitRuleException">
    /// <see cref="VisitRule.JobLocked"/> for a Completed or Canceled Job, checked first (Design Note 3.5-T1a, decision A1);
    /// <see cref="VisitRule.PastLocked"/> for a Visit that is over, checked next (Design Note 3.3-T1b, decision C1);
    /// <see cref="VisitRule.VisitsRequired"/> for the only Visit.
    /// </exception>
    /// <exception cref="ArgumentException">The id is not a Visit of this Job.</exception>
    public void RemoveVisit(Guid visitId, DateTime localNow)
    {
        GuardNotLocked();
        var stored = FindVisit(visitId);

        if (IsOver(stored, localNow))
        {
            throw new VisitRuleException(VisitRule.PastLocked);
        }

        if (_visits.Count <= JobRules.MinVisits)
        {
            throw new VisitRuleException(VisitRule.VisitsRequired);
        }

        _visits.Remove(stored);
        Version++;
    }

    /// <summary>
    /// Adds an Expense after the others in the added order (<see cref="Expense.Position"/> one above the highest) and raises
    /// <see cref="Version"/> by 1, so a second device that read the Job before cannot add a 21st Expense (Story 6.1, Design
    /// Note 6.1-T1, decision A). The Job's status is not checked: an Active, a Completed and a Canceled Job all take one.
    /// Every Expense change (add, <see cref="UpdateExpense"/>, <see cref="RemoveExpense"/>) raises <see cref="Version"/> by 1
    /// (Design Note 6.2-T1, decisions B and C), so the Job's version always tells that its Expenses changed.
    /// </summary>
    /// <param name="name">Required; trimmed, one line, up to 100 characters.</param>
    /// <param name="amount">More than 0 and up to 999,999.99, with at most 2 decimals (<see cref="ExpenseRules.IsValidAmount"/>).</param>
    /// <param name="utcNow">The current time: the new Expense's id is a version 7 GUID made from it.</param>
    /// <returns>The new Expense, with its own id and <see cref="Expense.JobId"/> set to <see cref="Id"/>.</returns>
    /// <exception cref="ArgumentException">A value breaks a rule; checked before the limit.</exception>
    /// <exception cref="ExpenseRuleException"><see cref="ExpenseRule.TooManyExpenses"/>: the Job already has 20 Expenses.</exception>
    public Expense AddExpense(string name, decimal amount, DateTimeOffset utcNow)
    {
        // The values first (decision C), so a broken value is an ArgumentException even at the limit.
        var (cleanName, cleanAmount) = GuardExpense(name, amount);

        if (_expenses.Count >= ExpenseRules.MaxExpenses)
        {
            throw new ExpenseRuleException(ExpenseRule.TooManyExpenses);
        }

        var position = _expenses.Count == 0 ? 0 : _expenses.Max(each => each.Position) + 1;

        // A version 7 GUID, made from the current time; GuardExpense has already rounded the amount to 2 decimal places.
        var added = Expense.Create(Guid.CreateVersion7(utcNow), Id, position, cleanName, cleanAmount);
        _expenses.Add(added);
        Version++;
        return added;
    }

    /// <summary>
    /// Replaces the name and the amount of one Expense (Story 6.2, Design Note 6.2-T1, decision B): the Expense's
    /// <see cref="Expense.Version"/> and <see cref="Version"/> each rise by 1, as every Expense change (<see cref="AddExpense"/>,
    /// edit, <see cref="RemoveExpense"/>) raises <see cref="Version"/> by 1; a stale copy is told by the Expense's own version.
    /// <see cref="Expense.Position"/>, and so the order, does not change. The Job's status is not checked: an Expense of an
    /// Active, a Completed and a Canceled Job can be edited.
    /// </summary>
    /// <param name="expenseId">An Expense of this Job.</param>
    /// <param name="name">Required; trimmed, one line, up to 100 characters, as in <see cref="AddExpense"/>.</param>
    /// <param name="amount">More than 0 and up to 999,999.99, with at most 2 decimals (<see cref="ExpenseRules.IsValidAmount"/>).</param>
    /// <returns>
    /// True when the Expense changed. False when the trimmed name and the rounded amount equal the stored ones: nothing is
    /// changed and neither <see cref="Expense.Version"/> nor <see cref="Version"/> rises.
    /// </returns>
    /// <exception cref="ArgumentException">The id is not an Expense of this Job, or a value breaks a rule.</exception>
    public bool UpdateExpense(Guid expenseId, string name, decimal amount)
    {
        var stored = FindExpense(expenseId);
        var (cleanName, cleanAmount) = GuardExpense(name, amount);

        if (stored.Name == cleanName && stored.Amount == cleanAmount)
        {
            return false;
        }

        stored.Update(cleanName, cleanAmount);
        Version++;
        return true;
    }

    /// <summary>
    /// Removes one Expense and raises <see cref="Version"/> by 1 (Story 6.2, Design Note 6.2-T1, decision C), as every Expense
    /// change (<see cref="AddExpense"/>, <see cref="UpdateExpense"/>, delete) does, and as <see cref="RemoveVisit"/> does. The
    /// other Expenses keep their <see cref="Expense.Position"/>.
    /// The Job's status is not checked, and the only Expense can be removed.
    /// </summary>
    /// <param name="expenseId">An Expense of this Job.</param>
    /// <exception cref="ArgumentException">The id is not an Expense of this Job.</exception>
    public void RemoveExpense(Guid expenseId)
    {
        _expenses.Remove(FindExpense(expenseId));
        Version++;
    }

    /// <summary>
    /// Cancels an Active Job: <see cref="Status"/> becomes Canceled, <see cref="CanceledOn"/> is <paramref name="today"/> and
    /// <see cref="Version"/> rises by 1; its Estimate, in any status, becomes Canceled (<see cref="Estimate.Cancel"/>), and so does its
    /// Invoice unless it is Paid (<see cref="Invoices.Invoice.Cancel"/>), and the documents that were open keep
    /// <paramref name="details"/> (BUG-054). The Visits are not touched.
    /// </summary>
    /// <param name="today">Today in the Provider's time zone (<see cref="JobRules.TodayIn"/>), worked out by the caller.</param>
    /// <param name="details">The current details of this Job and its Customer (<see cref="DocumentDetails.Of"/>).</param>
    /// <exception cref="JobStatusRuleException">
    /// <see cref="JobStatusRule.CompletedLocked"/> for a Completed Job; <see cref="JobStatusRule.AlreadyCanceled"/> for a Canceled one.
    /// </exception>
    /// <exception cref="ArgumentException"><paramref name="today"/> is <c>default</c> (Design Note 3.5-T1b, decision D1).</exception>
    public void Cancel(DateOnly today, DocumentDetails details)
    {
        ArgumentNullException.ThrowIfNull(details);

        if (today == default)
        {
            throw new ArgumentException("The cancel date is required.", nameof(today));
        }

        switch (Status)
        {
            case JobStatus.Completed:
                throw new JobStatusRuleException(JobStatusRule.CompletedLocked);
            case JobStatus.Canceled:
                throw new JobStatusRuleException(JobStatusRule.AlreadyCanceled);
        }

        Status = JobStatus.Canceled;
        CanceledOn = today;
        Version++;
        CarryStatusToDocuments(details);
    }

    /// <summary>
    /// Moves a Canceled Job back to Active: <see cref="CanceledOn"/> is cleared and <see cref="Version"/> rises by 1; its
    /// Estimate comes back as a Draft without the Customer's answer (<see cref="Estimate.Reactivate"/>) and its Canceled Invoice as
    /// Pending (<see cref="Invoices.Invoice.Reactivate"/>), both with the link stopped until Generate link. The Visits are not touched.
    /// </summary>
    /// <exception cref="JobStatusRuleException"><see cref="JobStatusRule.NotCanceled"/> for an Active or a Completed Job.</exception>
    public void MoveToActive()
    {
        if (Status != JobStatus.Canceled)
        {
            throw new JobStatusRuleException(JobStatusRule.NotCanceled);
        }

        Status = JobStatus.Active;
        CanceledOn = null;
        Version++;
        CarryStatusToDocuments();
    }

    /// <summary>
    /// Completes an Active Job once it is paid (Epic 8 calls it directly): <see cref="Status"/> becomes Completed,
    /// <see cref="PaidOn"/> is <paramref name="paidOn"/> and <see cref="Version"/> rises by 1. The Visits, the Estimate and the
    /// Invoice are not touched.
    /// </summary>
    /// <param name="paidOn">The day the payment was made; any real date.</param>
    /// <exception cref="JobStatusRuleException"><see cref="JobStatusRule.NotActive"/> for a Canceled or a Completed Job.</exception>
    /// <exception cref="ArgumentException"><paramref name="paidOn"/> is <c>default</c>.</exception>
    public void Complete(DateOnly paidOn)
    {
        if (paidOn == default)
        {
            throw new ArgumentException("The payment date is required.", nameof(paidOn));
        }

        if (Status != JobStatus.Active)
        {
            throw new JobStatusRuleException(JobStatusRule.NotActive);
        }

        Status = JobStatus.Completed;
        PaidOn = paidOn;
        Version++;
        CarryStatusToDocuments();
    }

    /// <summary>
    /// Whether the Job can be deleted now (<see cref="JobRules.CanBeDeleted"/>, the one delete guard; Story 3.6).
    /// </summary>
    public bool CanBeDeleted => JobRules.CanBeDeleted(Status, Estimate?.Status, Invoice?.Status);

    /// <summary>
    /// Changes the description and the address of an Active Job and raises <see cref="Version"/> by 1 (Story 3.6, Design Note
    /// 3.6-T1). The Customer, the Visits, the status and <see cref="CreatedOn"/> are not touched. A real change of either value also
    /// raises the Version of the open documents, which show them, so a Customer with the page open is told (BUG-054): the documents
    /// must be loaded.
    /// </summary>
    /// <param name="description">Required; trimmed, one line, up to 100 characters.</param>
    /// <param name="address">Optional; the Customer address rules, up to 250 characters. Empty means none.</param>
    /// <exception cref="ArgumentException">A value breaks a rule; checked before the status.</exception>
    /// <exception cref="JobRuleException">
    /// <see cref="JobRule.Locked"/> for a Canceled Job; <see cref="JobRule.CompletedLocked"/> for a Completed one.
    /// </exception>
    public void Update(string description, string? address)
    {
        // Every value is checked first, as Cancel checks its date: a bad value is the caller's bug, not a Job rule.
        var cleanDescription = GuardOneLineText(description, JobRules.DescriptionMaxLength, nameof(description))
            ?? throw new ArgumentException("Description is required.", nameof(description));
        var cleanAddress = GuardAddress(address);

        if (JobRules.IsLocked(Status))
        {
            throw new JobRuleException(LockRule());
        }

        if (Description != cleanDescription || Address != cleanAddress)
        {
            Estimate?.ShownDetailsChanged();
            Invoice?.ShownDetailsChanged();
        }

        Description = cleanDescription;
        Address = cleanAddress;
        Version++;
    }

    /// <summary>
    /// Checks that the Job can be deleted (Story 3.6, Design Note 3.6-T1): the status lock first, then the delete guard.
    /// Changes nothing; the caller removes the Job.
    /// </summary>
    /// <exception cref="JobRuleException">
    /// <see cref="JobRule.CompletedLocked"/> for a Completed Job; <see cref="JobRule.Locked"/> for a Canceled one;
    /// <see cref="JobRule.CannotBeDeleted"/> when <see cref="CanBeDeleted"/> is false.
    /// </exception>
    public void GuardDelete()
    {
        // The status lock first (Design Note 3.6-T1, section 4.7), so a locked Job answers as for an edit.
        if (JobRules.IsLocked(Status))
        {
            throw new JobRuleException(LockRule());
        }

        if (!CanBeDeleted)
        {
            throw new JobRuleException(JobRule.CannotBeDeleted);
        }
    }

    // The one cascade of a status change to the Job's documents (Story 4.12, Design Note 4.12-T1; FR20), run last by Cancel,
    // MoveToActive and Complete, so a refused change never reaches it; the documents are saved with the Job in one save. The
    // documents raise their own Version, never Job.Version; the Invoice follows as the Estimate (Story 5.4, Design Note 5.4-T1). The
    // delete side is JobRepository.Remove. Only Cancel gives details: the documents it closes keep them (BUG-054).
    private void CarryStatusToDocuments(DocumentDetails? details = null)
    {
        switch (Status)
        {
            case JobStatus.Canceled:
                // Canceled whatever the Customer answered; the link stops at once. A Paid Invoice is left as it is.
                ArgumentNullException.ThrowIfNull(details);
                Estimate?.Cancel(details);
                Invoice?.Cancel(details);
                break;
            case JobStatus.Active:
                // Today only MoveToActive gets here. Reactivate changes only a Canceled Estimate: a Draft again, the answer
                // cleared, the link stopped until Generate link; the Invoice likewise comes back Pending.
                Estimate?.Reactivate();
                Invoice?.Reactivate();
                break;
            case JobStatus.Completed:
                // Completing a paid Job leaves its Estimate and Invoice as they are.
                break;
            default:
                throw new InvalidOperationException($"No document rule for the Job status {Status}.");
        }
    }

    // A Completed or Canceled Job locks every Visit, checked before every other Visit rule (Design Note 3.5-T1a, decision A1).
    private void GuardNotLocked()
    {
        if (JobRules.IsLocked(Status))
        {
            throw new VisitRuleException(VisitRule.JobLocked);
        }
    }

    // Which locked-Job rule an edit or a delete breaks (JobRules.IsLocked decides whether it is locked at all): a Completed
    // Job has its own code; any other locked status is job.locked.
    private JobRule LockRule() => Status == JobStatus.Completed ? JobRule.CompletedLocked : JobRule.Locked;

    private static bool IsOver(Visit visit, DateTime localNow) =>
        JobRules.IsVisitLocked(visit.Date, visit.StartTime, visit.EndTime, localNow);

    private static void GuardNotOver(VisitInput visit, DateTime localNow)
    {
        if (JobRules.IsVisitLocked(visit.Date, visit.StartTime, visit.EndTime, localNow))
        {
            throw new ArgumentException("A Visit cannot be already over in the Provider's time zone.", nameof(visit));
        }
    }

    private Visit FindVisit(Guid visitId) =>
        _visits.Find(visit => visit.Id == visitId)
            ?? throw new ArgumentException("The Visit is not a Visit of this Job.", nameof(visitId));

    private Expense FindExpense(Guid expenseId) =>
        _expenses.Find(expense => expense.Id == expenseId)
            ?? throw new ArgumentException("The Expense is not an Expense of this Job.", nameof(expenseId));

    // The Expense rules of an add and an edit (ExpenseRules): the name trimmed, one line, up to 100 characters; the amount more
    // than 0 up to 999,999.99 with at most 2 decimals, stored at 2 decimal places (80.250 as 80.25, equal by value), so the
    // answer shows what the database and every later read give.
    private static (string Name, decimal Amount) GuardExpense(string name, decimal amount)
    {
        var cleanName = GuardOneLineText(name, ExpenseRules.NameMaxLength, nameof(name))
            ?? throw new ArgumentException("An Expense name is required.", nameof(name));

        if (!ExpenseRules.IsValidAmount(amount))
        {
            throw new ArgumentException(
                string.Create(
                    CultureInfo.InvariantCulture,
                    $"The amount must be more than 0 and at most {ExpenseRules.AmountMax} with at most {ExpenseRules.AmountDecimals} decimal places."),
                nameof(amount));
        }

        return (cleanName, decimal.Round(amount, ExpenseRules.AmountDecimals));
    }

    private static string? GuardAddress(string? address)
    {
        var cleaned = CustomerRules.CleanText(address);
        if (cleaned is null)
        {
            return null;
        }

        if (cleaned.Length > JobRules.AddressMaxLength)
        {
            throw new ArgumentException($"Address must be at most {JobRules.AddressMaxLength} characters.", nameof(address));
        }

        if (!CustomerRules.IsValidAddressText(cleaned))
        {
            throw new ArgumentException("Address has a character that is not allowed.", nameof(address));
        }

        return cleaned;
    }

    /// <returns>The cleaned text; null when it is empty (the caller decides whether that is allowed).</returns>
    private static string? GuardOneLineText(string? value, int maxLength, string parameterName)
    {
        var cleaned = JobRules.CleanText(value);
        if (cleaned is null)
        {
            return null;
        }

        if (!JobRules.IsSingleLine(cleaned))
        {
            throw new ArgumentException("The text must be on one line.", parameterName);
        }

        if (cleaned.Length > maxLength)
        {
            throw new ArgumentException($"The text must be at most {maxLength} characters.", parameterName);
        }

        return cleaned;
    }

    private static List<VisitInput> GuardVisits(IReadOnlyList<VisitInput> visits, DateTime localNow)
    {
        if (visits.Count is < JobRules.MinVisits or > JobRules.MaxVisits)
        {
            throw new ArgumentException(
                $"A Job needs {JobRules.MinVisits} to {JobRules.MaxVisits} Visits.", nameof(visits));
        }

        return [.. visits.Select(visit =>
        {
            var clean = GuardVisit(visit);
            GuardNotOver(clean, localNow);
            return clean;
        })];
    }

    // The rules of every Visit, new or changed; the caller adds the date rule (a day for a new Job, the lock for a Visit
    // added to or changed on a Job).
    private static VisitInput GuardVisit(VisitInput visit)
    {
        ArgumentNullException.ThrowIfNull(visit);

        // An earlier end is the next day (decision F); only a Visit of no length is refused.
        if (visit.EndTime == visit.StartTime)
        {
            throw new ArgumentException("A Visit's end time must differ from its start time.", nameof(visit));
        }

        var purpose = GuardOneLineText(visit.Purpose, JobRules.PurposeMaxLength, nameof(visit))
            ?? throw new ArgumentException("A Visit purpose is required.", nameof(visit));

        return visit with { Purpose = purpose };
    }
}