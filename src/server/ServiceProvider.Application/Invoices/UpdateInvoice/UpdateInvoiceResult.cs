using ServiceProvider.Application.Estimates;

namespace ServiceProvider.Application.Invoices.UpdateInvoice;

/// <summary>
/// Outcome of editing a Pending Invoice (Story 5.7, Design Note 5.7/5.8-T1): the Invoice as saved, refused fields or a refused
/// rule, not found, or changed elsewhere. Expected outcomes, not exceptions; the API maps each one to a response.
/// </summary>
public sealed class UpdateInvoiceResult
{
    private UpdateInvoiceResult(UpdateInvoiceStatus status, InvoiceDetails? invoice, IReadOnlyList<EstimateError> errors)
    {
        Status = status;
        Invoice = invoice;
        Errors = errors;
    }

    public UpdateInvoiceStatus Status { get; }

    /// <summary>The Invoice read back after the save; set only when <see cref="Status"/> is <see cref="UpdateInvoiceStatus.Changed"/>.</summary>
    public InvoiceDetails? Invoice { get; }

    /// <summary>Every error; set only when <see cref="Status"/> is <see cref="UpdateInvoiceStatus.Invalid"/>.</summary>
    public IReadOnlyList<EstimateError> Errors { get; }

    public static UpdateInvoiceResult Changed(InvoiceDetails invoice) => new(UpdateInvoiceStatus.Changed, invoice, []);

    public static UpdateInvoiceResult Invalid(IReadOnlyList<EstimateError> errors) => new(UpdateInvoiceStatus.Invalid, null, errors);

    public static UpdateInvoiceResult NotFound() => new(UpdateInvoiceStatus.NotFound, null, []);

    public static UpdateInvoiceResult ChangedElsewhere() => new(UpdateInvoiceStatus.ChangedElsewhere, null, []);
}

/// <summary>How editing a Pending Invoice ended.</summary>
public enum UpdateInvoiceStatus
{
    /// <summary>The Invoice is changed and saved.</summary>
    Changed,

    /// <summary>Invalid Line items, or the Invoice is not Pending (an error on <c>id</c>, the Invoice's state); nothing was saved.</summary>
    Invalid,

    /// <summary>The Invoice does not exist or is another Provider's; the two are never told apart.</summary>
    NotFound,

    /// <summary>The version is not the Invoice's, or another save changed it after it was loaded.</summary>
    ChangedElsewhere,
}