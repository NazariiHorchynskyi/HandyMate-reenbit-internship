using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Domain.Invoices;

/// <summary>
/// The Invoice of a <see cref="Job"/> (Story 5.1, Design Note 5.1-T1): a number in the Provider's own Invoice sequence, a status,
/// the day it was made in the Provider's time zone, and a copy of the approved Estimate (the Customer's name and phone, the Job's
/// address, the tax name and rate, the subtotal, tax and total, the Line items), never worked out again. A Job has at most one. It
/// belongs to exactly one Provider: <see cref="ProviderId"/> is set once, by <see cref="CreateFromEstimate"/>.
/// </summary>
public sealed class Invoice : IProviderOwned
{
    private readonly List<InvoiceLineItem> _items = [];

    // Used by EF Core to materialize rows; application code uses CreateFromEstimate.
    private Invoice()
    {
        Number = string.Empty;
        CustomerName = string.Empty;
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

    /// <summary>The Customer's name, copied from the Estimate.</summary>
    public string CustomerName { get; private set; }

    /// <summary>The Customer's phone (10 digits), copied from the Estimate; null when it had none.</summary>
    public string? CustomerPhone { get; private set; }

    /// <summary>The Job's address, copied from the Estimate; null when none.</summary>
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

    /// <summary>The edit-conflict version: 0 for a new Invoice.</summary>
    public int Version { get; private set; }

    /// <summary>The Line items in the order they were entered in.</summary>
    public IReadOnlyList<InvoiceLineItem> Items => [.. _items.OrderBy(item => item.Position)];

    /// <summary>
    /// Makes the Pending Invoice of <paramref name="job"/> from its approved <paramref name="estimate"/> (Story 5.1) with
    /// <see cref="Version"/> 0, takes the Provider's next Invoice number (<see cref="Provider.TakeNextInvoiceNumber"/>, which raises
    /// the Provider's version too) and attaches it to the Job (<see cref="Job.Invoice"/>). Every check runs before the number is
    /// taken, so a refused Invoice does not use one.
    /// </summary>
    /// <param name="provider">The Estimate's Provider; its time zone gives <see cref="CreatedOn"/>.</param>
    /// <param name="job">The Estimate's Job, without an Invoice.</param>
    /// <param name="estimate">An Approved Estimate of <paramref name="job"/>.</param>
    /// <param name="utcNow">The approval time, with a zero offset.</param>
    /// <exception cref="ArgumentException">The Job, the Estimate and the Provider don't belong together.</exception>
    /// <exception cref="InvalidOperationException">The Estimate is not Approved, or the Job already has an Invoice.</exception>
    public static Invoice CreateFromEstimate(Provider provider, Job job, Estimate estimate, DateTimeOffset utcNow)
    {
        ArgumentNullException.ThrowIfNull(provider);
        ArgumentNullException.ThrowIfNull(job);
        ArgumentNullException.ThrowIfNull(estimate);

        throw new NotImplementedException($"5.1-T1 at {utcNow:O}");
    }
}