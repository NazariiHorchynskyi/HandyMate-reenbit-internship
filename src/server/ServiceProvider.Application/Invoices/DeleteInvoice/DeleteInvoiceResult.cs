namespace ServiceProvider.Application.Invoices.DeleteInvoice;

/// <summary>
/// Outcome of deleting a Pending Invoice (Story 5.8, Design Note 5.7/5.8-T1): deleted, refused by the Pending rule, not found, or
/// changed elsewhere. Expected outcomes, not exceptions; the API maps each one to a response.
/// </summary>
public sealed class DeleteInvoiceResult
{
    private DeleteInvoiceResult(DeleteInvoiceStatus status, IReadOnlyList<InvoiceError> errors)
    {
        Status = status;
        Errors = errors;
    }

    public DeleteInvoiceStatus Status { get; }

    /// <summary>Every error; set only when <see cref="Status"/> is <see cref="DeleteInvoiceStatus.Invalid"/>.</summary>
    public IReadOnlyList<InvoiceError> Errors { get; }

    public static DeleteInvoiceResult Deleted() => new(DeleteInvoiceStatus.Deleted, []);

    public static DeleteInvoiceResult Invalid(IReadOnlyList<InvoiceError> errors) => new(DeleteInvoiceStatus.Invalid, errors);

    public static DeleteInvoiceResult NotFound() => new(DeleteInvoiceStatus.NotFound, []);

    public static DeleteInvoiceResult ChangedElsewhere() => new(DeleteInvoiceStatus.ChangedElsewhere, []);
}

/// <summary>How deleting a Pending Invoice ended.</summary>
public enum DeleteInvoiceStatus
{
    /// <summary>The Invoice and its Line items are deleted.</summary>
    Deleted,

    /// <summary>The Invoice is not Pending (<c>invoice.not_pending</c> on <c>id</c>); nothing was deleted.</summary>
    Invalid,

    /// <summary>The Invoice does not exist, was already deleted, or is another Provider's; the cases are never told apart.</summary>
    NotFound,

    /// <summary>The version is not the Invoice's, or another save changed it after it was loaded.</summary>
    ChangedElsewhere,
}