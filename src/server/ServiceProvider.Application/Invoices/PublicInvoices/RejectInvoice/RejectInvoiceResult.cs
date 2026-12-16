using ServiceProvider.Application.Invoices.PublicInvoices.PayInvoice;

namespace ServiceProvider.Application.Invoices.PublicInvoices.RejectInvoice;

/// <summary>
/// Outcome of the Customer's rejection (Design Note 5.10/5.11-T1, section 2): the view read back, or why nothing was saved.
/// Expected outcomes, not exceptions; the Api maps each one to a response.
/// </summary>
public sealed class RejectInvoiceResult
{
    private RejectInvoiceResult(RejectInvoiceOutcome outcome, PublicInvoiceView? view, PublicInvoiceAnswer? answer, IReadOnlyList<InvoiceError> errors)
    {
        Outcome = outcome;
        View = view;
        Answer = answer;
        Errors = errors;
    }

    public RejectInvoiceOutcome Outcome { get; }

    /// <summary>The Customer's view read back after the save; set only when <see cref="Outcome"/> is <see cref="RejectInvoiceOutcome.Rejected"/>.</summary>
    public PublicInvoiceView? View { get; }

    /// <summary>The answer saved; set only when <see cref="Outcome"/> is <see cref="RejectInvoiceOutcome.AlreadyAnswered"/>.</summary>
    public PublicInvoiceAnswer? Answer { get; }

    /// <summary>The comment errors; set only when <see cref="Outcome"/> is <see cref="RejectInvoiceOutcome.Invalid"/>.</summary>
    public IReadOnlyList<InvoiceError> Errors { get; }

    public static RejectInvoiceResult Rejected(PublicInvoiceView view) => new(RejectInvoiceOutcome.Rejected, view, null, []);

    public static RejectInvoiceResult LinkExpired() => new(RejectInvoiceOutcome.LinkExpired, null, null, []);

    public static RejectInvoiceResult Canceled() => new(RejectInvoiceOutcome.Canceled, null, null, []);

    public static RejectInvoiceResult AlreadyAnswered(PublicInvoiceAnswer answer) => new(RejectInvoiceOutcome.AlreadyAnswered, null, answer, []);

    public static RejectInvoiceResult ChangedElsewhere() => new(RejectInvoiceOutcome.ChangedElsewhere, null, null, []);

    public static RejectInvoiceResult Invalid(IReadOnlyList<InvoiceError> errors) => new(RejectInvoiceOutcome.Invalid, null, null, errors);
}

/// <summary>How the Customer's rejection ended.</summary>
public enum RejectInvoiceOutcome
{
    /// <summary>Saved with its event: 200 with the view.</summary>
    Rejected,

    /// <summary>An unknown or badly shaped token, a deleted Invoice, or a Pending one whose link does not work, also when found so after a lost save: 404, as the read.</summary>
    LinkExpired,

    /// <summary>The Invoice is Canceled: 410, as the read.</summary>
    Canceled,

    /// <summary>The Invoice is already Paid or Rejected, or this rejection was saved and its read-back found nothing: 409 with the saved answer.</summary>
    AlreadyAnswered,

    /// <summary>The version is not the Invoice's, or another save changed it and it is Pending with a working link: 409.</summary>
    ChangedElsewhere,

    /// <summary>The comment is missing or too long: 400 with the error on <c>comment</c>.</summary>
    Invalid,
}