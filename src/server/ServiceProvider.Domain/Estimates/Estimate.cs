using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Domain.Estimates;

/// <summary>
/// The Estimate of a <see cref="Job"/> (Story 4.1, Design Note 4.1-T1): a number, a status, the day it was made in the
/// Provider's time zone, once closed a copy of the Job and Customer details (<see cref="DocumentDetails"/>, BUG-054), a copy of the Provider's tax
/// name and rate and the worked-out subtotal, tax and total (Design Note 4.3-T1), the edit-conflict version and the Line items. A Job has at most one. It belongs to exactly one Provider: <see cref="ProviderId"/> is set once, by
/// <see cref="Create"/>. The company block of the document is not stored; it is read live from the Provider's profile.
/// </summary>
public sealed class Estimate : IProviderOwned
{
    private readonly List<EstimateLineItem> _items = [];

    // Used by EF Core to materialize rows; application code uses Create.
    private Estimate()
    {
        Number = string.Empty;
    }

    public Guid Id { get; private set; }

    /// <summary>The Provider the Estimate belongs to; never changes.</summary>
    public Guid ProviderId { get; private set; }

    /// <summary>The Job the Estimate was made in; never changes.</summary>
    public Guid JobId { get; private set; }

    /// <summary>The number in the Provider's sequence, e.g. <c>E-0001</c> (<see cref="EstimateRules.FormatNumber"/>).</summary>
    public string Number { get; private set; }

    /// <summary><see cref="EstimateStatus.Draft"/> for a new Estimate.</summary>
    public EstimateStatus Status { get; private set; }

    /// <summary>The day the Estimate was made, in the Provider's time zone.</summary>
    public DateOnly CreatedOn { get; private set; }

    /// <summary>
    /// The Job's title kept when the Estimate was closed (<see cref="Approve"/> or <see cref="Cancel"/>); null while it is open (Draft
    /// or NotApproved), as <see cref="CustomerName"/>, <see cref="CustomerPhone"/> and <see cref="Address"/>: an open Estimate shows
    /// the current details of its Job and Customer. The status decides which ones to show, never a null check (BUG-054).
    /// </summary>
    public string? JobTitle { get; private set; }

    /// <summary>The Customer's name kept when the Estimate was closed; null while it is open.</summary>
    public string? CustomerName { get; private set; }

    /// <summary>The Customer's first phone (10 digits) kept when the Estimate was closed; null while it is open, or when the Customer had none.</summary>
    public string? CustomerPhone { get; private set; }

    /// <summary>The Job's address kept when the Estimate was closed; null while it is open, or when the Job had none.</summary>
    public string? Address { get; private set; }

    /// <summary>The tax name copied from the Provider's Tax settings when the Estimate was made and again at each <see cref="Update"/>; null with no Taxable item, or when the settings had no name.</summary>
    public string? TaxName { get; private set; }

    /// <summary>The tax rate in percent copied from the Provider's Tax settings when the Estimate was made and again at each <see cref="Update"/>; null with no Taxable item.</summary>
    public decimal? TaxRate { get; private set; }

    /// <summary>The sum of quantity times unit price of the Line items, without tax.</summary>
    public decimal Subtotal { get; private set; }

    /// <summary>The tax on the Taxable Line items, rounded half-up to the cent; null with no Taxable Line item.</summary>
    public decimal? Tax { get; private set; }

    /// <summary>The subtotal plus the tax.</summary>
    public decimal Total { get; private set; }

    /// <summary>The edit-conflict version: 0 for a new Estimate, raised by 1 on each status change, by each <see cref="Update"/>
    /// and, while open, by an edit of the Job or Customer details it shows (<see cref="ShownDetailsChanged"/>, and CustomerRepository in SQL).</summary>
    public int Version { get; private set; }

    /// <summary>The secret part of the Estimate's link (<see cref="DocumentLinkToken"/>); null until the first <see cref="GenerateLink"/>. Kept by <see cref="Update"/>, <see cref="Revise"/>, <see cref="Cancel"/> and <see cref="Reactivate"/>, so an Estimate has one link.</summary>
    public string? LinkToken { get; private set; }

    /// <summary>When the link stops working (<see cref="DocumentRules.IsLinkWorking"/>); set by <see cref="GenerateLink"/> and <see cref="Revise"/> (now + 7 days); null before the first <see cref="GenerateLink"/> and after <see cref="Cancel"/> and <see cref="Reactivate"/>.</summary>
    public DateTimeOffset? LinkExpiresAt { get; private set; }

    /// <summary>The day the Customer approved the Estimate, in the Provider's time zone (Story 4.8); null otherwise.</summary>
    public DateOnly? ApprovedOn { get; private set; }

    /// <summary>The day the Customer did not approve (rejected) the Estimate, in the Provider's time zone (Story 4.9); null otherwise.</summary>
    public DateOnly? NotApprovedOn { get; private set; }

    /// <summary>The Customer's comment with a rejection, trimmed, as plain text (Story 4.9); cleared by <see cref="Approve"/> and <see cref="Reactivate"/>, kept by <see cref="Cancel"/> and <see cref="Revise"/> (the reads show it only while <see cref="NotApprovedOn"/> is set).</summary>
    public string? CustomerComment { get; private set; }

    /// <summary>The Line items in the order they were entered in.</summary>
    public IReadOnlyList<EstimateLineItem> Items => [.. _items.OrderBy(item => item.Position)];

    /// <summary>
    /// Makes the Draft Estimate of <paramref name="job"/> with <see cref="Version"/> 0, takes the Provider's next number
    /// (<see cref="Provider.TakeNextEstimateNumber"/>, which raises the Provider's version too) and attaches it to the Job
    /// (<see cref="Job.Estimate"/>). Every value is checked before the number is taken, so a refused Estimate does not use one.
    /// </summary>
    /// <param name="provider">The signed-in Provider, who owns <paramref name="job"/>; its time zone gives <see cref="CreatedOn"/>.</param>
    /// <param name="job">An Active Job without an Estimate.</param>
    /// <param name="customer">The Customer of <paramref name="job"/>, checked only: a Draft stores no details (<see cref="DocumentDetails"/>).</param>
    /// <param name="utcNow">The creation time, with a zero offset.</param>
    /// <param name="items">1 to <see cref="EstimateRules.MaxItems"/>; each name trimmed, one line, up to 100 characters; price 0 to 999,999.99 with at most 2 decimals; quantity from 1 to <see cref="EstimateRules.QuantityMax"/>.</param>
    /// <exception cref="ArgumentException">A value breaks a rule, a Line item is Taxable and the Provider's tax rate is 0 (<see cref="EstimateRules.IsTaxRateMissing"/>), or the Job and Customer are not the Provider's own.</exception>
    /// <exception cref="InvalidOperationException">The Job is not Active or already has an Estimate.</exception>
    public static Estimate Create(
        Provider provider,
        Job job,
        Customer customer,
        DateTimeOffset utcNow,
        IReadOnlyList<EstimateLineItemInput> items)
    {
        ArgumentNullException.ThrowIfNull(provider);
        ArgumentNullException.ThrowIfNull(job);
        ArgumentNullException.ThrowIfNull(customer);
        ArgumentNullException.ThrowIfNull(items);

        if (job.ProviderId != provider.Id || customer.ProviderId != provider.Id || job.CustomerId != customer.Id)
        {
            throw new ArgumentException("The Job and the Customer must be the Provider's own, and the Customer the Job's.", nameof(job));
        }

        if (job.Status != JobStatus.Active)
        {
            throw new InvalidOperationException("An Estimate can be made only in an Active Job.");
        }

        if (job.Estimate is not null)
        {
            throw new InvalidOperationException("The Job already has an Estimate.");
        }

        // Every check runs here, before the number is taken (Design Notes 4.3-T1 and 4.4-T1).
        var state = PricedLineItems.Prepare(provider, items);
        var today = JobRules.TodayIn(utcNow, provider.TimeZoneId);

        var estimate = new Estimate
        {
            // A version 7 GUID, made from the creation time.
            Id = Guid.CreateVersion7(utcNow),
            ProviderId = provider.Id,
            JobId = job.Id,
            Number = provider.TakeNextEstimateNumber(),
            Status = EstimateStatus.Draft,
            CreatedOn = today,
            Version = 0,
        };
        estimate.ApplyItems(state, utcNow);
        job.AttachEstimate(estimate);
        return estimate;
    }

    /// <summary>
    /// Replaces the Line items of a Draft with <paramref name="items"/> (new ids, <see cref="EstimateLineItem.Position"/> = the order
    /// sent), copies the Provider's current tax name and rate, works out the money again and raises <see cref="Version"/> by 1
    /// (Story 4.4, Design Note 4.4-T1). The number, the day, the status and the Provider stay.
    /// Every check runs before anything changes, so a refused edit keeps the old Line items.
    /// </summary>
    /// <param name="provider">The signed-in Provider, who owns the Estimate; its Tax settings are the current ones.</param>
    /// <param name="utcNow">The edit time, with a zero offset; it makes the new Line item ids.</param>
    /// <param name="items">The same rules as <see cref="Create"/>.</param>
    /// <exception cref="EstimateRuleException">The Estimate is not a Draft (<see cref="GuardDraft"/>); checked first.</exception>
    /// <exception cref="ArgumentException">A value breaks a rule, a Line item is Taxable and the tax rate is 0, or the Provider is not the owner.</exception>
    public void Update(Provider provider, DateTimeOffset utcNow, IReadOnlyList<EstimateLineItemInput> items)
    {
        ArgumentNullException.ThrowIfNull(provider);
        ArgumentNullException.ThrowIfNull(items);

        GuardDraft();

        if (provider.Id != ProviderId)
        {
            throw new ArgumentException("The Estimate must be the Provider's own.", nameof(provider));
        }

        var state = PricedLineItems.Prepare(provider, items);

        ApplyItems(state, utcNow);
        Version++;
    }

    /// <summary>Throws <see cref="EstimateRuleException"/> with <see cref="EstimateRule.NotDraft"/> when the status is not <see cref="EstimateStatus.Draft"/>: only a Draft can be edited or deleted.</summary>
    /// <exception cref="EstimateRuleException">The Estimate is Approved, NotApproved or Canceled.</exception>
    public void GuardDraft()
    {
        if (Status != EstimateStatus.Draft)
        {
            throw new EstimateRuleException(EstimateRule.NotDraft);
        }
    }

    /// <summary>
    /// Throws <see cref="EstimateRuleException"/> with <see cref="EstimateRule.Invoiced"/> when the Estimate's Job has an Invoice
    /// (Story 5.1, Design Note 5.1-T1): the Invoice is a copy of the approved Estimate, so after Cancel job and Move to Active the
    /// Draft again can't be edited, deleted or revised. The handlers check it after <see cref="GuardDraft"/> or
    /// <see cref="GuardRevisable"/>. Generate link is still allowed: it changes no item.
    /// </summary>
    /// <param name="jobHasInvoice">Whether the Estimate's Job has an Invoice.</param>
    /// <exception cref="EstimateRuleException">The Job has an Invoice.</exception>
    public static void GuardNotInvoiced(bool jobHasInvoice)
    {
        if (jobHasInvoice)
        {
            throw new EstimateRuleException(EstimateRule.Invoiced);
        }
    }

    /// <summary>
    /// Revises a Not approved Estimate (Story 4.11, Design Note 4.11-T1): replaces its Line items as <see cref="Update"/> does
    /// (new ids, the order sent, the Provider's current tax name and rate, the money worked out again), makes it a Draft, clears
    /// <see cref="NotApprovedOn"/> (a Not approved Estimate has no <see cref="ApprovedOn"/>), sets <see cref="LinkExpiresAt"/> to <paramref name="utcNow"/> +
    /// <see cref="DocumentRules.LinkLifetime"/> (a new 7 days even while the old link works) and raises <see cref="Version"/> by 1.
    /// <see cref="LinkToken"/>, <see cref="CustomerComment"/> (shown only while Not approved, replaced by the next rejection), the
    /// number and the day stay. Every check runs before anything changes, so a refused Revise changes
    /// nothing. No event: the events record the Customer's answers only.
    /// </summary>
    /// <param name="provider">The signed-in Provider, who owns the Estimate; its Tax settings are the current ones.</param>
    /// <param name="utcNow">The time of the revise, with a zero offset; it makes the new Line item ids and the link time.</param>
    /// <param name="items">The same rules as <see cref="Create"/>.</param>
    /// <exception cref="EstimateRuleException">The Estimate is not Not approved (<see cref="GuardRevisable"/>); checked first.</exception>
    /// <exception cref="ArgumentException">A value breaks a rule, a Line item is Taxable and the tax rate is 0, or the Provider is not the owner.</exception>
    public void Revise(Provider provider, DateTimeOffset utcNow, IReadOnlyList<EstimateLineItemInput> items)
    {
        ArgumentNullException.ThrowIfNull(provider);
        ArgumentNullException.ThrowIfNull(items);

        GuardRevisable();

        if (provider.Id != ProviderId)
        {
            throw new ArgumentException("The Estimate must be the Provider's own.", nameof(provider));
        }

        var state = PricedLineItems.Prepare(provider, items);
        var linkExpiresAt = utcNow + DocumentRules.LinkLifetime;

        ApplyItems(state, utcNow);
        Status = EstimateStatus.Draft;
        NotApprovedOn = null;
        LinkExpiresAt = linkExpiresAt;
        Version++;
    }

    /// <summary>Throws <see cref="EstimateRuleException"/> with <see cref="EstimateRule.NotRevisable"/> when the status is not <see cref="EstimateStatus.NotApproved"/>: only an Estimate the Customer did not approve can be revised.</summary>
    /// <exception cref="EstimateRuleException">The Estimate is a Draft, Approved or Canceled.</exception>
    public void GuardRevisable()
    {
        if (Status != EstimateStatus.NotApproved)
        {
            throw new EstimateRuleException(EstimateRule.NotRevisable);
        }
    }

    /// <summary>
    /// Gives a Draft its link (Story 4.6, Design Note 4.6-T1): with no token, a new one; with a token whose link doesn't work
    /// (expired, or cleared by <see cref="Reactivate"/>), the same token. Either way <see cref="LinkExpiresAt"/> becomes
    /// <paramref name="utcNow"/> + <see cref="DocumentRules.LinkLifetime"/>. While the link works nothing changes. The number,
    /// the status, the Line items and <see cref="Version"/> never change.
    /// </summary>
    /// <param name="utcNow">The time of Generate link, with a zero offset.</param>
    /// <returns>True when the token or its expiry changed; false when the link already worked.</returns>
    /// <exception cref="EstimateRuleException">The Estimate is not a Draft (<see cref="GuardDraft"/>); nothing changes.</exception>
    public bool GenerateLink(DateTimeOffset utcNow)
    {
        GuardDraft();

        if (DocumentRules.IsLinkWorking(LinkExpiresAt, utcNow))
        {
            return false;
        }

        // One link per Estimate: a token is made once and kept (the BA's decision, 4 Dec 2026).
        LinkToken ??= DocumentLinkToken.New();
        LinkExpiresAt = utcNow + DocumentRules.LinkLifetime;
        return true;
    }

    /// <summary>
    /// The Customer approves a Draft from the link (Story 4.8, Design Note 4.8-T1): Approved, <see cref="ApprovedOn"/> = today in
    /// the Provider's time zone, <paramref name="details"/> kept, <see cref="Version"/> raised by 1. The link fields don't change.
    /// </summary>
    /// <param name="utcNow">The time of the answer, with a zero offset.</param>
    /// <param name="timeZoneId">The Provider's time zone (the day of the answer).</param>
    /// <param name="details">The current details of the Job and its Customer, which the Estimate keeps from now on.</param>
    /// <returns>The <see cref="EstimateEventType.EstimateApproved"/> event to save with the Estimate.</returns>
    /// <exception cref="EstimateRuleException">Canceled (<see cref="EstimateRule.NotDraft"/>) or already answered (<see cref="EstimateRule.AlreadyAnswered"/>); nothing changes.</exception>
    public EstimateEvent Approve(DateTimeOffset utcNow, string timeZoneId, DocumentDetails details)
    {
        ArgumentNullException.ThrowIfNull(details);

        GuardAnswerable();

        var today = JobRules.TodayIn(utcNow, timeZoneId);

        Status = EstimateStatus.Approved;
        ApprovedOn = today;
        NotApprovedOn = null;
        CustomerComment = null;
        KeepDetails(details);
        Version++;
        return EstimateEvent.For(this, EstimateEventType.EstimateApproved, utcNow, today, null);
    }

    /// <summary>
    /// The Customer rejects a Draft from the link with a comment (Story 4.9, Design Note 4.8-T1): NotApproved,
    /// <see cref="NotApprovedOn"/> = today in the Provider's time zone, <see cref="CustomerComment"/> trimmed
    /// (<see cref="DocumentRules.CleanComment"/>), <see cref="Version"/> raised by 1. The link fields don't change.
    /// </summary>
    /// <param name="comment">The comment as typed: required, up to <see cref="DocumentRules.CommentMaxLength"/> characters after trimming.</param>
    /// <param name="utcNow">The time of the answer, with a zero offset.</param>
    /// <param name="timeZoneId">The Provider's time zone (the day of the answer).</param>
    /// <returns>The <see cref="EstimateEventType.EstimateNotApproved"/> event, with the comment, to save with the Estimate.</returns>
    /// <exception cref="EstimateRuleException">Canceled (<see cref="EstimateRule.NotDraft"/>) or already answered (<see cref="EstimateRule.AlreadyAnswered"/>); checked first; nothing changes.</exception>
    /// <exception cref="ArgumentException">The comment is blank or too long; nothing changes.</exception>
    public EstimateEvent Reject(string? comment, DateTimeOffset utcNow, string timeZoneId)
    {
        GuardAnswerable();

        var clean = DocumentRules.CleanComment(comment)
            ?? throw new ArgumentException("A comment is required.", nameof(comment));

        if (clean.Length > DocumentRules.CommentMaxLength)
        {
            throw new ArgumentException($"A comment must be at most {DocumentRules.CommentMaxLength} characters.", nameof(comment));
        }

        var today = JobRules.TodayIn(utcNow, timeZoneId);

        Status = EstimateStatus.NotApproved;
        ApprovedOn = null;
        NotApprovedOn = today;
        CustomerComment = clean;
        Version++;
        return EstimateEvent.For(this, EstimateEventType.EstimateNotApproved, utcNow, today, clean);
    }

    /// <summary>Sets the Estimate to Canceled with its Job (<see cref="Job.Cancel"/>), stops its link and raises <see cref="Version"/> by 1; one that is Canceled already is left as it is.</summary>
    /// <remarks>
    /// Any other status goes to Canceled, Approved and NotApproved included. The answer fields stay while Canceled and are cleared
    /// by <see cref="Reactivate"/>, so the Customer's answer does not count after Move to Active. This is the rule
    /// of FR20 (BA decision, 24 Nov 2026): canceling a Job cancels its Estimate, and moving the Job back to Active makes the
    /// Estimate a Draft, so the earlier approval no longer counts (see <see cref="Reactivate"/>). The link stops working at once:
    /// <see cref="LinkExpiresAt"/> is cleared and <see cref="LinkToken"/> kept, as by <see cref="Reactivate"/>, so the Customer page
    /// finds the token with no time (review of PR #426; Design Note 4.6-T1). An Approved Estimate keeps the details of its approval;
    /// an open one keeps <paramref name="details"/> (BUG-054).
    /// </remarks>
    /// <param name="details">The current details of the Job and its Customer.</param>
    internal void Cancel(DocumentDetails details)
    {
        ArgumentNullException.ThrowIfNull(details);

        if (Status == EstimateStatus.Canceled)
        {
            return;
        }

        if (Status != EstimateStatus.Approved)
        {
            KeepDetails(details);
        }

        Status = EstimateStatus.Canceled;
        LinkExpiresAt = null;
        Version++;
    }

    /// <summary>Brings a Canceled Estimate back to Draft with its Job (<see cref="Job.MoveToActive"/>) and raises <see cref="Version"/> by 1; any other status is left as it is.</summary>
    /// <remarks>
    /// The status before the cancel is not remembered, so an Estimate that was Approved or NotApproved comes back as a Draft. This
    /// is the rule of FR20 (BA decision, 24 Nov 2026), not a loss by accident. The link stays stopped: <see cref="LinkExpiresAt"/>
    /// is cleared (already by <see cref="Cancel"/>; cleared here too, so a link can never come back with the status) and
    /// <see cref="LinkToken"/> kept, so the next <see cref="GenerateLink"/> gives the same link for a new 7 days
    /// (the BA's decision, 4 Dec 2026; Design Note 4.6-T1). The kept details are cleared: a Draft shows the current ones (BUG-054).
    /// </remarks>
    internal void Reactivate()
    {
        if (Status != EstimateStatus.Canceled)
        {
            return;
        }

        Status = EstimateStatus.Draft;
        LinkExpiresAt = null;
        // A Draft never carries an answer (Design Note 4.8-T1, decision 9); the events stay.
        ApprovedOn = null;
        NotApprovedOn = null;
        CustomerComment = null;
        JobTitle = null;
        CustomerName = null;
        CustomerPhone = null;
        Address = null;
        Version++;
    }

    // Only a Draft can be answered: a Canceled one is not a Draft, an answered one says so (Design Note 4.8-T1).
    private void GuardAnswerable()
    {
        if (Status is EstimateStatus.Approved or EstimateStatus.NotApproved)
        {
            throw new EstimateRuleException(EstimateRule.AlreadyAnswered);
        }

        GuardDraft();
    }

    /// <summary>
    /// The Job's title or address, which an open Estimate shows, was edited (BUG-054): <see cref="Version"/> rises by 1, so the Customer's
    /// page says the Estimate was updated and an answer to the old details is refused. A closed one shows its own copy and is left as it
    /// is. The Customer's name and phone do the same in SQL, over all their Jobs (CustomerRepository).
    /// </summary>
    internal void ShownDetailsChanged()
    {
        if (Status is EstimateStatus.Draft or EstimateStatus.NotApproved)
        {
            Version++;
        }
    }

    // The one writer of the kept details (Approve and Cancel), together with the closing status.
    private void KeepDetails(DocumentDetails details)
    {
        JobTitle = details.JobTitle;
        CustomerName = details.CustomerName;
        CustomerPhone = details.CustomerPhone;
        Address = details.Address;
    }

    // Sets the tax copy, the money and the new Line items from checked values.
    private void ApplyItems(PricedLineItems state, DateTimeOffset utcNow)
    {
        // The new list is built first, so a throw changes nothing.
        var newItems = state.Items.Select((item, position) =>
            // A version 7 GUID, made from the time of the change.
            EstimateLineItem.Create(Guid.CreateVersion7(utcNow), Id, position, item)).ToList();

        TaxName = state.TaxName;
        TaxRate = state.TaxRate;
        Subtotal = state.Subtotal;
        Tax = state.Tax;
        Total = state.Total;
        _items.Clear();
        _items.AddRange(newItems);
    }
}