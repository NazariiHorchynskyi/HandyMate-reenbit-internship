using ServiceProvider.Application.Estimates;

namespace ServiceProvider.Application.Invoices.ReviseInvoice;

/// <summary>
/// Outcome of revising a Rejected Invoice (Story 5.11, Design Note 5.10/5.11-T1): the Invoice as saved, refused fields or a
/// refused rule, not found, or changed elsewhere. Expected outcomes, not exceptions; the API maps each one to a response.
/// </summary>
public sealed class ReviseInvoiceResult
{
    private ReviseInvoiceResult(ReviseInvoiceStatus status, InvoiceDetails? invoice, IReadOnlyList<EstimateError> errors)
    {
        Status = status;
        Invoice = invoice;
        Errors = errors;
    }

    public ReviseInvoiceStatus Status { get; }

    /// <summary>The Invoice read back after the save; set only when <see cref="Status"/> is <see cref="ReviseInvoiceStatus.Changed"/>.</summary>
    public InvoiceDetails? Invoice { get; }

    /// <summary>Every error; set only when <see cref="Status"/> is <see cref="ReviseInvoiceStatus.Invalid"/>.</summary>
    public IReadOnlyList<EstimateError> Errors { get; }

    public static ReviseInvoiceResult Changed(InvoiceDetails invoice) => new(ReviseInvoiceStatus.Changed, invoice, []);

    public static ReviseInvoiceResult Invalid(IReadOnlyList<EstimateError> errors) => new(ReviseInvoiceStatus.Invalid, null, errors);

    public static ReviseInvoiceResult NotFound() => new(ReviseInvoiceStatus.NotFound, null, []);

    public static ReviseInvoiceResult ChangedElsewhere() => new(ReviseInvoiceStatus.ChangedElsewhere, null, []);
}

/// <summary>How revising a Rejected Invoice ended.</summary>
public enum ReviseInvoiceStatus
{
    /// <summary>The Invoice is Pending again with the new Line items, and saved.</summary>
    Changed,

    /// <summary>Invalid Line items, or the Invoice is not Rejected (an error on <c>id</c>, the Invoice's state); nothing was saved.</summary>
    Invalid,

    /// <summary>The Invoice does not exist or is another Provider's; the two are never told apart.</summary>
    NotFound,

    /// <summary>The version is not the Invoice's, or another save changed it after it was loaded.</summary>
    ChangedElsewhere,
}