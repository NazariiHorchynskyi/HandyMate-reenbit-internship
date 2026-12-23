using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Application.Invoices.PublicInvoices.PayInvoice;

/// <summary>
/// Outcome of the Customer's payment (Design Note 5.9-T1, section 2): the view read back, or why nothing was saved. Expected
/// outcomes, not exceptions; the Api maps each one to a response.
/// </summary>
public sealed class PayInvoiceResult
{
    private PayInvoiceResult(PayInvoiceOutcome outcome, PublicInvoiceView? view, PublicInvoiceAnswer? answer)
    {
        Outcome = outcome;
        View = view;
        Answer = answer;
    }

    public PayInvoiceOutcome Outcome { get; }

    /// <summary>The Customer's view read back after the save; set only when <see cref="Outcome"/> is <see cref="PayInvoiceOutcome.Paid"/>.</summary>
    public PublicInvoiceView? View { get; }

    /// <summary>The answer saved; set only when <see cref="Outcome"/> is <see cref="PayInvoiceOutcome.AlreadyAnswered"/>.</summary>
    public PublicInvoiceAnswer? Answer { get; }

    public static PayInvoiceResult Paid(PublicInvoiceView view) => new(PayInvoiceOutcome.Paid, view, null);

    public static PayInvoiceResult LinkExpired() => new(PayInvoiceOutcome.LinkExpired, null, null);

    public static PayInvoiceResult Canceled() => new(PayInvoiceOutcome.Canceled, null, null);

    public static PayInvoiceResult AlreadyAnswered(PublicInvoiceAnswer answer) => new(PayInvoiceOutcome.AlreadyAnswered, null, answer);

    public static PayInvoiceResult ChangedElsewhere() => new(PayInvoiceOutcome.ChangedElsewhere, null, null);
}

/// <summary>How the Customer's payment ended.</summary>
public enum PayInvoiceOutcome
{
    /// <summary>Saved with its event: 200 with the view.</summary>
    Paid,

    /// <summary>An unknown or badly shaped token, a deleted Invoice, or a Pending one whose link does not work, also when found so after a lost save: 404, as the read.</summary>
    LinkExpired,

    /// <summary>The Invoice is Canceled: 410, as the read.</summary>
    Canceled,

    /// <summary>The Invoice is already Paid or Rejected, or this payment was saved and its read-back found nothing: 409 with the saved answer.</summary>
    AlreadyAnswered,

    /// <summary>The version is not the Invoice's, or another save changed the Invoice or its Job and it is Pending with a working link: 409.</summary>
    ChangedElsewhere,
}

/// <summary>The Customer's saved answer: <c>PaidOn</c> with <c>PaymentMethod</c>, or <c>RejectedOn</c> with the comment (only while <c>RejectedOn</c> is set).</summary>
public sealed record PublicInvoiceAnswer(DateOnly? PaidOn, PaymentMethod? PaymentMethod, DateOnly? RejectedOn, string? CustomerComment);