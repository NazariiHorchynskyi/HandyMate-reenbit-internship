namespace ServiceProvider.Application.Invoices.PayInvoiceInCash;

/// <summary>
/// Outcome of Paid in cash (Story 5.9, Design Note 5.9-T1, decision 20): the Invoice read back, refused by the Pending rule, not
/// found, or changed elsewhere. Expected outcomes, not exceptions; the Api maps each one to a response.
/// </summary>
public sealed class PayInvoiceInCashResult
{
    private PayInvoiceInCashResult(PayInvoiceInCashStatus status, InvoiceDetails? invoice, IReadOnlyList<InvoiceError> errors)
    {
        Status = status;
        Invoice = invoice;
        Errors = errors;
    }

    public PayInvoiceInCashStatus Status { get; }

    /// <summary>The Invoice read back, Paid; set only when <see cref="Status"/> is <see cref="PayInvoiceInCashStatus.Paid"/>.</summary>
    public InvoiceDetails? Invoice { get; }

    /// <summary>Every error; set only when <see cref="Status"/> is <see cref="PayInvoiceInCashStatus.Invalid"/>.</summary>
    public IReadOnlyList<InvoiceError> Errors { get; }

    public static PayInvoiceInCashResult Paid(InvoiceDetails invoice) => new(PayInvoiceInCashStatus.Paid, invoice, []);

    public static PayInvoiceInCashResult Invalid(IReadOnlyList<InvoiceError> errors) => new(PayInvoiceInCashStatus.Invalid, null, errors);

    public static PayInvoiceInCashResult NotFound() => new(PayInvoiceInCashStatus.NotFound, null, []);

    public static PayInvoiceInCashResult ChangedElsewhere() => new(PayInvoiceInCashStatus.ChangedElsewhere, null, []);
}

/// <summary>How Paid in cash ended.</summary>
public enum PayInvoiceInCashStatus
{
    /// <summary>Saved: the Invoice is Paid in Cash and its Job Completed.</summary>
    Paid,

    /// <summary>The Invoice is not Pending (<c>invoice.not_pending</c> on <c>id</c>); nothing was saved.</summary>
    Invalid,

    /// <summary>The Invoice (or its Job) does not exist or is another Provider's; the two are never told apart.</summary>
    NotFound,

    /// <summary>The version is not the Invoice's, or another save (a Customer's payment, an edit, a Cancel) changed the Invoice or its Job; nothing was saved.</summary>
    ChangedElsewhere,
}