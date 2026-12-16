namespace ServiceProvider.Application.Invoices.GenerateInvoiceLink;

/// <summary>
/// Outcome of Generate link for an Invoice (Story 5.3, Design Note 5.3-T1): the Invoice with its working link, refused by the
/// Pending rule, not found, or changed elsewhere. Expected outcomes, not exceptions; the API maps each one to a response.
/// </summary>
public sealed class GenerateInvoiceLinkResult
{
    private GenerateInvoiceLinkResult(GenerateInvoiceLinkStatus status, InvoiceDetails? invoice, IReadOnlyList<InvoiceError> errors)
    {
        Status = status;
        Invoice = invoice;
        Errors = errors;
    }

    public GenerateInvoiceLinkStatus Status { get; }

    /// <summary>The Invoice read back, with its link; set only when <see cref="Status"/> is <see cref="GenerateInvoiceLinkStatus.Generated"/>.</summary>
    public InvoiceDetails? Invoice { get; }

    /// <summary>Every error; set only when <see cref="Status"/> is <see cref="GenerateInvoiceLinkStatus.Invalid"/>.</summary>
    public IReadOnlyList<InvoiceError> Errors { get; }

    public static GenerateInvoiceLinkResult Generated(InvoiceDetails invoice) => new(GenerateInvoiceLinkStatus.Generated, invoice, []);

    public static GenerateInvoiceLinkResult Invalid(IReadOnlyList<InvoiceError> errors) => new(GenerateInvoiceLinkStatus.Invalid, null, errors);

    public static GenerateInvoiceLinkResult NotFound() => new(GenerateInvoiceLinkStatus.NotFound, null, []);

    public static GenerateInvoiceLinkResult ChangedElsewhere() => new(GenerateInvoiceLinkStatus.ChangedElsewhere, null, []);
}

/// <summary>How Generate link for an Invoice ended.</summary>
public enum GenerateInvoiceLinkStatus
{
    /// <summary>The Invoice has a working link: a new one, a renewed one, or the one it already had.</summary>
    Generated,

    /// <summary>The Invoice is not Pending (<c>invoice.not_pending</c> on <c>id</c>); nothing was saved.</summary>
    Invalid,

    /// <summary>The Invoice does not exist or is another Provider's; the two are never told apart.</summary>
    NotFound,

    /// <summary>Another save changed the Invoice after it was loaded, and it has no working link now.</summary>
    ChangedElsewhere,
}