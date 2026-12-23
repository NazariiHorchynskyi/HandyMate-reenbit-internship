using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Domain.Invoices;

/// <summary>
/// The Invoice of a <see cref="Job"/> (Story 5.1, Design Note 5.1-T1): a number in the Provider's own Invoice sequence, a status,
/// the day it was made in the Provider's time zone, and a copy of the approved Estimate (the tax name and rate, the subtotal,
/// tax and total, the Line items); once closed it also keeps the Job and Customer details (<see cref="DocumentDetails"/>, BUG-054). Only an Edit of a Pending Invoice
/// (<see cref="Update"/>, Story 5.7) replaces the Line items and works the money out again. A Job has at most one. It
/// belongs to exactly one Provider: <see cref="ProviderId"/> is set once, by <see cref="CreateFromEstimate"/> or, with no Estimate, by <see cref="Create"/> (Story 5.2).
/// </summary>
public sealed class Invoice : IProviderOwned
{
    private readonly List<InvoiceLineItem> _items = [];

    // Used by EF Core to materialize rows; application code uses Create and CreateFromEstimate.
    private Invoice()
    {
        Number = string.Empty;
    }

    public Guid Id { get; private set; }

    /// <summary>The Provider the Invoice belongs to; never changes.</summary>
    public Guid ProviderId { get; private set; }

    /// <summary>The Job of the Invoice; never changes.</summary>
    public Guid JobId { get; private set; }

    /// <summary>The number in the Provider's Invoice sequence, e.g. <c>I-0001</c> (<see cref="InvoiceRules.FormatNumber"/>).</summary>
    public string Number { get; private set; }

    /// <summary><see cref="InvoiceStatus.Pending"/> for a new Invoice.</summary>
    public InvoiceStatus Status { get; private set; }

    /// <summary>The day the Invoice was made, in the Provider's time zone.</summary>
    public DateOnly CreatedOn { get; private set; }

    /// <summary>
    /// The Job's title kept when the Invoice was closed (<see cref="Pay"/>, <see cref="PayInCash"/> or <see cref="Cancel"/>); null while
    /// it is open (Pending or Rejected), as <see cref="CustomerName"/>, <see cref="CustomerPhone"/> and <see cref="Address"/>: an open
    /// Invoice shows the current details of its Job and Customer. The status decides which ones to show, never a null check (BUG-054).
    /// </summary>
    public string? JobTitle { get; private set; }

    /// <summary>The Customer's name kept when the Invoice was closed; null while it is open.</summary>
    public string? CustomerName { get; private set; }

    /// <summary>The Customer's first phone (10 digits) kept when the Invoice was closed; null while it is open, or when the Customer had none.</summary>
    public string? CustomerPhone { get; private set; }

    /// <summary>The Job's address kept when the Invoice was closed; null while it is open, or when the Job had none.</summary>
    public string? Address { get; private set; }

    /// <summary>The tax name, copied from the Estimate; null with no Taxable item or no name.</summary>
    public string? TaxName { get; private set; }

    /// <summary>The tax rate in percent, copied from the Estimate; null with no Taxable item.</summary>
    public decimal? TaxRate { get; private set; }

    /// <summary>The subtotal, copied from the Estimate.</summary>
    public decimal Subtotal { get; private set; }

    /// <summary>The tax, copied from the Estimate; null with no Taxable item.</summary>
    public decimal? Tax { get; private set; }

    /// <summary>The total, copied from the Estimate.</summary>
    public decimal Total { get; private set; }

    /// <summary>The edit-conflict version: 0 for a new Invoice, raised by 1 on each status change, by each <see cref="Update"/>
    /// and, while open, by an edit of the Job or Customer details it shows (<see cref="ShownDetailsChanged"/>, and CustomerRepository in SQL).</summary>
    public int Version { get; private set; }

    /// <summary>The secret part of the Invoice's link (<see cref="DocumentLinkToken"/>, shared with the Estimate); null until the first <see cref="GenerateLink"/>, then kept, so an Invoice has one link.</summary>
    public string? LinkToken { get; private set; }

    /// <summary>When the link stops working (<see cref="DocumentRules.IsLinkWorking"/>); set by <see cref="GenerateLink"/> and <see cref="Revise"/> (now + 7 days); null before the first one.</summary>
    public DateTimeOffset? LinkExpiresAt { get; private set; }

    /// <summary>The day the Invoice was paid, in the Provider's time zone (written by <see cref="Pay"/> and <see cref="PayInCash"/>); null until then.</summary>
    public DateOnly? PaidOn { get; private set; }

    /// <summary>The moment the Customer paid, with a zero offset (written by <see cref="Pay"/> and <see cref="PayInCash"/>); null until then.</summary>
    public DateTimeOffset? PaidAt { get; private set; }

    /// <summary>How the Invoice was paid (written with <see cref="PaidOn"/> by <see cref="Pay"/> (Online) and <see cref="PayInCash"/> (Cash)); null until Paid.</summary>
    public PaymentMethod? PaymentMethod { get; private set; }

    /// <summary>The day the Customer rejected the Invoice, in the Provider's time zone (written by <see cref="Reject"/>, cleared by <see cref="Revise"/> and <see cref="Reactivate"/>, kept by <see cref="Cancel"/>); null otherwise.</summary>
    public DateOnly? RejectedOn { get; private set; }

    /// <summary>The Customer's comment with a rejection (written by <see cref="Reject"/>, trimmed); kept after a <see cref="Revise"/>, cleared by <see cref="Reactivate"/> and shown only while <see cref="RejectedOn"/> is set.</summary>
    public string? CustomerComment { get; private set; }

    /// <summary>The Line items in the order they were entered in.</summary>
    public IReadOnlyList<InvoiceLineItem> Items => [.. _items.OrderBy(item => item.Position)];

    /// <summary>
    /// Makes the Pending Invoice of <paramref name="job"/> directly from Line items, with no Estimate (Story 5.2, Design Note
    /// 5.2-T1) and with <see cref="Version"/> 0: the Line items are checked and the tax copy and the money worked out by the same
    /// shared piece as an Estimate's (<see cref="PricedLineItems.Prepare"/>), the Provider's next Invoice number is taken
    /// (<see cref="Provider.TakeNextInvoiceNumber"/>, which raises the Provider's version too) and the Invoice is attached to the
    /// Job (<see cref="Job.Invoice"/>). Every check runs before the number is taken, so a refused Invoice does not use one.
    /// </summary>
    /// <param name="provider">The signed-in Provider, who owns <paramref name="job"/>; its time zone gives <see cref="CreatedOn"/> and its Tax settings the tax.</param>
    /// <param name="job">An Active Job without an Estimate and without an Invoice.</param>
    /// <param name="customer">The Customer of <paramref name="job"/>, checked only: a Pending Invoice stores no details (<see cref="DocumentDetails"/>).</param>
    /// <param name="utcNow">The creation time, with a zero offset.</param>
    /// <param name="items">1 to <see cref="EstimateRules.MaxItems"/>; the rules of an Estimate's Line items.</param>
    /// <exception cref="ArgumentException">A value breaks a rule, a Line item is Taxable and the Provider's tax rate is 0, or the Job and Customer are not the Provider's own.</exception>
    /// <exception cref="InvalidOperationException">The Job is not Active, or already has an Estimate or an Invoice.</exception>
    public static Invoice Create(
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
            throw new InvalidOperationException("An Invoice can be made directly only in an Active Job.");
        }

        if (job.Estimate is not null)
        {
            throw new InvalidOperationException("The Job has an Estimate, so its Invoice comes from the approval.");
        }

        if (job.Invoice is not null)
        {
            throw new InvalidOperationException("The Job already has an Invoice.");
        }

        // Every check runs here, before the number is taken.
        var state = PricedLineItems.Prepare(provider, items);
        var today = JobRules.TodayIn(utcNow, provider.TimeZoneId);

        var invoice = new Invoice
        {
            // A version 7 GUID, made from the creation time.
            Id = Guid.CreateVersion7(utcNow),
            ProviderId = provider.Id,
            JobId = job.Id,
            Number = provider.TakeNextInvoiceNumber(),
            Status = InvoiceStatus.Pending,
            CreatedOn = today,
            TaxName = state.TaxName,
            TaxRate = state.TaxRate,
            Subtotal = state.Subtotal,
            Tax = state.Tax,
            Total = state.Total,
            Version = 0,
        };
        invoice._items.AddRange(state.Items.Select((item, position) =>
            // A version 7 GUID, made from the creation time.
            InvoiceLineItem.Create(Guid.CreateVersion7(utcNow), invoice.Id, position, item)));
        job.AttachInvoice(invoice);
        return invoice;
    }

    /// <summary>
    /// Makes the Pending Invoice of <paramref name="job"/> from its approved <paramref name="estimate"/> (Story 5.1, and again after
    /// a delete, Story 5.8) with <see cref="Version"/> 0, dated <paramref name="utcNow"/>'s day in the Provider's time zone (Design
    /// Note 5.7/5.8-T1: on approval that is the approval day, on Add again today), takes the Provider's next Invoice number
    /// (<see cref="Provider.TakeNextInvoiceNumber"/>, which raises the Provider's version too) and attaches it to the Job
    /// (<see cref="Job.Invoice"/>). The items, the tax and the money are the Estimate's, never the current Settings; the
    /// details the Estimate keeps are not copied, as a Pending Invoice shows the current ones (BUG-054). Every check runs before the
    /// number is taken, so a refused Invoice does not use one.
    /// </summary>
    /// <param name="provider">The Estimate's Provider, whose next Invoice number it takes and whose time zone gives <see cref="CreatedOn"/>.</param>
    /// <param name="job">The Estimate's Job, without an Invoice.</param>
    /// <param name="estimate">An Approved Estimate of <paramref name="job"/>.</param>
    /// <param name="utcNow">The approval time, or the time of Add again, with a zero offset.</param>
    /// <exception cref="ArgumentException">The Job, the Estimate and the Provider don't belong together.</exception>
    /// <exception cref="InvalidOperationException">The Estimate is not Approved, or the Job already has an Invoice.</exception>
    public static Invoice CreateFromEstimate(Provider provider, Job job, Estimate estimate, DateTimeOffset utcNow)
    {
        ArgumentNullException.ThrowIfNull(provider);
        ArgumentNullException.ThrowIfNull(job);
        ArgumentNullException.ThrowIfNull(estimate);

        if (job.ProviderId != provider.Id || estimate.ProviderId != provider.Id || estimate.JobId != job.Id)
        {
            throw new ArgumentException("The Job and the Estimate must be the Provider's own, and the Estimate the Job's.", nameof(job));
        }

        if (estimate.Status != EstimateStatus.Approved)
        {
            throw new InvalidOperationException("An Invoice is made only from an Approved Estimate.");
        }

        if (job.Invoice is not null)
        {
            throw new InvalidOperationException("The Job already has an Invoice.");
        }

        // Every check runs above, before the number is taken (Design Note 5.1-T1).
        var invoice = new Invoice
        {
            // A version 7 GUID, made from the approval time.
            Id = Guid.CreateVersion7(utcNow),
            ProviderId = provider.Id,
            JobId = job.Id,
            Number = provider.TakeNextInvoiceNumber(),
            Status = InvoiceStatus.Pending,
            // On approval utcNow is the approval time, so the Invoice and the answer show the same day; on Add again it is today.
            CreatedOn = JobRules.TodayIn(utcNow, provider.TimeZoneId),
            TaxName = estimate.TaxName,
            TaxRate = estimate.TaxRate,
            Subtotal = estimate.Subtotal,
            Tax = estimate.Tax,
            Total = estimate.Total,
            Version = 0,
        };
        invoice._items.AddRange(estimate.Items.Select(item =>
            // A version 7 GUID, made from the approval time.
            InvoiceLineItem.CopyOf(Guid.CreateVersion7(utcNow), invoice.Id, item)));
        job.AttachInvoice(invoice);
        return invoice;
    }

    /// <summary>
    /// Gives a Pending Invoice its link (Story 5.3, Design Note 5.3-T1), as <see cref="Estimate.GenerateLink"/> does for a Draft:
    /// with no token, a new one; with a token whose link doesn't work (expired, or no time after Move to Active), the same token.
    /// Either way <see cref="LinkExpiresAt"/> becomes <paramref name="utcNow"/> + <see cref="DocumentRules.LinkLifetime"/>. While the
    /// link works nothing changes. The number, the status, the Line items and <see cref="Version"/> never change. It is not the only
    /// writer of <see cref="LinkExpiresAt"/>: <see cref="Revise"/> sets it too, to a new 7 days even while the old link works.
    /// </summary>
    /// <param name="utcNow">The time of Generate link, with a zero offset.</param>
    /// <returns>True when the token or its expiry changed; false when the link already worked.</returns>
    /// <exception cref="InvoiceRuleException">The Invoice is not Pending (<see cref="GuardPending"/>); nothing changes.</exception>
    public bool GenerateLink(DateTimeOffset utcNow)
    {
        GuardPending();

        if (DocumentRules.IsLinkWorking(LinkExpiresAt, utcNow))
        {
            return false;
        }

        // One link per Invoice: a token is made once and kept, as the Estimate's.
        LinkToken ??= DocumentLinkToken.New();
        LinkExpiresAt = utcNow + DocumentRules.LinkLifetime;
        return true;
    }

    /// <summary>
    /// The Customer pays a Pending Invoice from the link (Story 5.9, Design Note 5.9-T1): Paid, <see cref="PaidOn"/> = today in the
    /// Provider's time zone, <see cref="PaidAt"/> = <paramref name="utcNow"/>, <paramref name="details"/> kept,
    /// <see cref="Version"/> raised by 1. The link fields don't change.
    /// </summary>
    /// <param name="utcNow">The time of the payment, with a zero offset.</param>
    /// <param name="timeZoneId">The Provider's time zone (the day of the payment).</param>
    /// <param name="details">The current details of the Job and its Customer, which the Invoice keeps from now on.</param>
    /// <returns>The <see cref="InvoiceEventType.InvoicePaid"/> event to save with the Invoice.</returns>
    /// <exception cref="InvoiceRuleException">Paid or Rejected (<see cref="InvoiceRule.AlreadyAnswered"/>) or Canceled (<see cref="InvoiceRule.NotPending"/>); nothing changes.</exception>
    public InvoiceEvent Pay(DateTimeOffset utcNow, string timeZoneId, DocumentDetails details)
    {
        ArgumentNullException.ThrowIfNull(details);

        if (Status is InvoiceStatus.Paid or InvoiceStatus.Rejected)
        {
            throw new InvoiceRuleException(InvoiceRule.AlreadyAnswered);
        }

        var today = MarkPaid(Domain.Invoices.PaymentMethod.Online, utcNow, timeZoneId, details);
        return InvoiceEvent.For(this, InvoiceEventType.InvoicePaid, utcNow, today, null);
    }

    /// <summary>
    /// The Customer rejects a Pending Invoice from the link with a comment (Story 5.10, Design Note 5.10/5.11-T1, decision 1): Rejected,
    /// <see cref="RejectedOn"/> = today in the Provider's time zone, <see cref="CustomerComment"/> trimmed
    /// (<see cref="DocumentRules.CleanComment"/>), <see cref="Version"/> raised by 1. The link fields don't change. The twin of
    /// <see cref="Pay"/> and of <see cref="Estimate.Reject"/>.
    /// </summary>
    /// <param name="comment">The comment as typed: required, up to <see cref="DocumentRules.CommentMaxLength"/> characters after trimming.</param>
    /// <param name="utcNow">The time of the answer, with a zero offset.</param>
    /// <param name="timeZoneId">The Provider's time zone (the day of the answer).</param>
    /// <returns>The <see cref="InvoiceEventType.InvoiceRejected"/> event, with the comment, to save with the Invoice.</returns>
    /// <exception cref="InvoiceRuleException">Paid or Rejected (<see cref="InvoiceRule.AlreadyAnswered"/>) or Canceled (<see cref="InvoiceRule.NotPending"/>); checked first; nothing changes.</exception>
    /// <exception cref="ArgumentException">The comment is blank or too long; nothing changes.</exception>
    public InvoiceEvent Reject(string? comment, DateTimeOffset utcNow, string timeZoneId)
    {
        // The state first, so the Customer hears "answered" or "expired" before a comment error.
        if (Status is InvoiceStatus.Paid or InvoiceStatus.Rejected)
        {
            throw new InvoiceRuleException(InvoiceRule.AlreadyAnswered);
        }

        GuardPending();

        var clean = DocumentRules.CleanComment(comment)
            ?? throw new ArgumentException("A comment is required.", nameof(comment));

        if (clean.Length > DocumentRules.CommentMaxLength)
        {
            throw new ArgumentException($"A comment must be at most {DocumentRules.CommentMaxLength} characters.", nameof(comment));
        }

        var today = JobRules.TodayIn(utcNow, timeZoneId);

        Status = InvoiceStatus.Rejected;
        RejectedOn = today;
        CustomerComment = clean;
        Version++;
        return InvoiceEvent.For(this, InvoiceEventType.InvoiceRejected, utcNow, today, clean);
    }

    /// <summary>
    /// Revises a Rejected Invoice (Story 5.11, Design Note 5.10/5.11-T1, decision 3): replaces its Line items as <see cref="Update"/>
    /// does, with the Provider's current tax, makes it Pending, clears <see cref="RejectedOn"/>, keeps <see cref="CustomerComment"/>
    /// and <see cref="LinkToken"/> (a token is made if there is none), sets <see cref="LinkExpiresAt"/> to <paramref name="utcNow"/> +
    /// <see cref="DocumentRules.LinkLifetime"/> and raises <see cref="Version"/> by 1. No event.
    /// </summary>
    /// <param name="provider">The signed-in Provider, who owns the Invoice; its Tax settings are the current ones.</param>
    /// <param name="utcNow">The time of the revise, with a zero offset; it makes the new Line item ids and the link time.</param>
    /// <param name="items">The same rules as <see cref="Create"/>.</param>
    /// <exception cref="InvoiceRuleException">The Invoice is not Rejected (<see cref="GuardRevisable"/>); checked first.</exception>
    /// <exception cref="ArgumentException">A value breaks a rule, a Line item is Taxable and the tax rate is 0, or the Provider is not the owner.</exception>
    public void Revise(Provider provider, DateTimeOffset utcNow, IReadOnlyList<EstimateLineItemInput> items)
    {
        ArgumentNullException.ThrowIfNull(provider);
        ArgumentNullException.ThrowIfNull(items);

        GuardRevisable();

        var state = PreparePricing(provider, items);
        var linkExpiresAt = utcNow + DocumentRules.LinkLifetime;

        ApplyItems(state, utcNow);
        Status = InvoiceStatus.Pending;
        RejectedOn = null;
        // A link time never exists without a token.
        LinkToken ??= DocumentLinkToken.New();
        LinkExpiresAt = linkExpiresAt;
        Version++;
    }

    /// <summary>Refuses any Invoice that is not Rejected (<see cref="InvoiceRule.NotRevisable"/>): only a rejected Invoice can be revised.</summary>
    /// <exception cref="InvoiceRuleException">The Invoice is Pending, Paid or Canceled.</exception>
    public void GuardRevisable()
    {
        if (Status != InvoiceStatus.Rejected)
        {
            throw new InvoiceRuleException(InvoiceRule.NotRevisable);
        }
    }

    /// <summary>
    /// The Provider records a payment in cash or by check (Story 5.9, Design Note 5.9-T1, decision 20): the same Paid step as
    /// <see cref="Pay"/>, started by the Provider, so a Pending Invoice only, with or without a link. Paid, <see cref="PaidOn"/> =
    /// today in the Provider's time zone, <see cref="PaidAt"/> = <paramref name="utcNow"/>, <see cref="PaymentMethod"/> Cash,
    /// <paramref name="details"/> kept, <see cref="Version"/> raised by 1. There is no event: the Provider did it themselves.
    /// </summary>
    /// <param name="utcNow">The time of the payment, with a zero offset.</param>
    /// <param name="timeZoneId">The Provider's time zone (the day of the payment).</param>
    /// <param name="details">The current details of the Job and its Customer, which the Invoice keeps from now on.</param>
    /// <exception cref="InvoiceRuleException">Not Pending (<see cref="InvoiceRule.NotPending"/>: Rejected, Paid or Canceled); nothing changes.</exception>
    public void PayInCash(DateTimeOffset utcNow, string timeZoneId, DocumentDetails details)
    {
        ArgumentNullException.ThrowIfNull(details);

        MarkPaid(Domain.Invoices.PaymentMethod.Cash, utcNow, timeZoneId, details);
    }

    /// <summary>
    /// Cancels the Invoice with its Job (Story 5.4, Design Note 5.4-T1); called only by the Job's status cascade. A Pending or
    /// Rejected Invoice becomes Canceled, its link stops at once (<see cref="LinkExpiresAt"/> null, the token kept) and
    /// <see cref="Version"/> rises by 1; it keeps <paramref name="details"/> (BUG-054). A Paid or Canceled Invoice is left as it is, with
    /// the details it has. The number and the Line items never change.
    /// </summary>
    /// <param name="details">The current details of the Job and its Customer.</param>
    public void Cancel(DocumentDetails details)
    {
        ArgumentNullException.ThrowIfNull(details);

        // A Paid Invoice stays as it was paid (Story 5.4). Paying completes its Job (Epic 8), which can't be canceled, so a Paid
        // Invoice should never get here; if Epic 8 ever pays without completing the Job, it is still left as it was.
        if (Status is InvoiceStatus.Paid or InvoiceStatus.Canceled)
        {
            return;
        }

        Status = InvoiceStatus.Canceled;
        LinkExpiresAt = null;
        KeepDetails(details);
        Version++;
    }

    /// <summary>
    /// Brings a Canceled Invoice back to Pending when its Job moves back to Active (Story 5.4, Design Note 5.4-T1); called only by
    /// the Job's status cascade. The link stays stopped (<see cref="LinkExpiresAt"/> null) until <see cref="GenerateLink"/>, which
    /// keeps the token; <see cref="Version"/> rises by 1. Any other status is left as it is. Every Canceled Invoice comes back, as
    /// only the Job cancels one today: a later story that lets the Provider cancel an Invoice on its own must tell the two apart
    /// here. A Rejected one that was canceled comes back Pending with <see cref="RejectedOn"/> and <see cref="CustomerComment"/> cleared
    /// (Story 5.10, Design Note 5.10/5.11-T1, decision 7), as <see cref="Estimate.Reactivate"/> does; <see cref="Cancel"/> keeps them.
    /// The kept details are cleared: a Pending Invoice shows the current ones (BUG-054).
    /// </summary>
    public void Reactivate()
    {
        if (Status != InvoiceStatus.Canceled)
        {
            return;
        }

        // A Rejected Invoice comes back Pending too: the status before the cancel is not kept, as for the Estimate's answer.
        // A Pending Invoice never shows a rejection: the date and the comment go.
        Status = InvoiceStatus.Pending;
        LinkExpiresAt = null;
        RejectedOn = null;
        CustomerComment = null;
        JobTitle = null;
        CustomerName = null;
        CustomerPhone = null;
        Address = null;
        Version++;
    }

    // The one Paid step of Pay and PayInCash, so the two cannot drift: Pending only, Paid, the Provider's day, the moment, the method, the details, Version.
    private DateOnly MarkPaid(PaymentMethod method, DateTimeOffset utcNow, string timeZoneId, DocumentDetails details)
    {
        GuardPending();

        var today = JobRules.TodayIn(utcNow, timeZoneId);

        Status = InvoiceStatus.Paid;
        PaidOn = today;
        PaidAt = utcNow;
        PaymentMethod = method;
        KeepDetails(details);
        Version++;
        return today;
    }

    /// <summary>
    /// The Job's title or address, which an open Invoice shows, was edited (BUG-054): <see cref="Version"/> rises by 1, so the Customer's
    /// page says the Invoice was updated and an answer to the old details is refused. A closed one shows its own copy and is left as it
    /// is. The Customer's name and phone do the same in SQL, over all their Jobs (CustomerRepository).
    /// </summary>
    internal void ShownDetailsChanged()
    {
        if (Status is InvoiceStatus.Pending or InvoiceStatus.Rejected)
        {
            Version++;
        }
    }

    // The one writer of the kept details (the Paid step and Cancel), together with the closing status.
    private void KeepDetails(DocumentDetails details)
    {
        JobTitle = details.JobTitle;
        CustomerName = details.CustomerName;
        CustomerPhone = details.CustomerPhone;
        Address = details.Address;
    }

    /// <summary>
    /// Replaces the Line items of a Pending Invoice (Story 5.7, Design Note 5.7/5.8-T1), as <see cref="Estimate.Update"/> does for a
    /// Draft: new ids, the order sent, the Provider's current tax name and rate (decided before the note: tax as on Estimates), the
    /// money worked out again by the shared <see cref="PricedLineItems.Prepare"/>, and <see cref="Version"/> raised by 1. The number,
    /// <see cref="CreatedOn"/>, the status and the link stay, so the Customer's link shows the new
    /// version. Every check runs before anything changes, so a refused edit keeps the old Line items.
    /// </summary>
    /// <param name="provider">The signed-in Provider, who owns the Invoice; its Tax settings are the current ones.</param>
    /// <param name="utcNow">The edit time, with a zero offset; it makes the new Line item ids.</param>
    /// <param name="items">The same rules as <see cref="Create"/>.</param>
    /// <exception cref="InvoiceRuleException">The Invoice is not Pending (<see cref="GuardPending"/>); checked first.</exception>
    /// <exception cref="ArgumentException">A value breaks a rule, a Line item is Taxable and the tax rate is 0, or the Provider is not the owner.</exception>
    public void Update(Provider provider, DateTimeOffset utcNow, IReadOnlyList<EstimateLineItemInput> items)
    {
        ArgumentNullException.ThrowIfNull(provider);
        ArgumentNullException.ThrowIfNull(items);

        GuardPending();

        var state = PreparePricing(provider, items);

        ApplyItems(state, utcNow);
        Version++;
    }

    // The one item step of Update and Revise, so the two cannot drift: the owner check and every item and tax check, before anything changes.
    private PricedLineItems PreparePricing(Provider provider, IReadOnlyList<EstimateLineItemInput> items)
    {
        if (provider.Id != ProviderId)
        {
            throw new ArgumentException("The Invoice must be the Provider's own.", nameof(provider));
        }

        return PricedLineItems.Prepare(provider, items);
    }

    // Sets the tax copy, the money and the new Line items from checked values.
    private void ApplyItems(PricedLineItems state, DateTimeOffset utcNow)
    {
        // The new list is built first, so nothing below can leave a half-changed Invoice.
        var newItems = state.Items.Select((item, position) =>
            // A version 7 GUID, made from the time of the change.
            InvoiceLineItem.Create(Guid.CreateVersion7(utcNow), Id, position, item)).ToList();

        TaxName = state.TaxName;
        TaxRate = state.TaxRate;
        Subtotal = state.Subtotal;
        Tax = state.Tax;
        Total = state.Total;
        _items.Clear();
        _items.AddRange(newItems);
    }

    /// <summary>Refuses any Invoice that is not Pending (Rejected, Paid, Canceled).</summary>
    /// <exception cref="InvoiceRuleException">The Invoice is not Pending (<see cref="InvoiceRule.NotPending"/>).</exception>
    public void GuardPending()
    {
        if (Status != InvoiceStatus.Pending)
        {
            throw new InvoiceRuleException(InvoiceRule.NotPending);
        }
    }
}